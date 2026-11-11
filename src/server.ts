import Fastify, { FastifyInstance } from "fastify";
import type { FastifyRequest, FastifyReply } from "fastify";
import { ParsedSpec } from "./parser";
import {
  generateRoutes,
  generateResponses,
  GeneratedResponse,
} from "./generator";
import {
  simulateResponses,
  SimulationConfig,
  EndpointSimConfig,
  applyLatency,
} from "./simulation";

export interface MockServerOptions {
  /** Global simulation config; disabled when omitted. */
  simulation?: SimulationConfig;
  /** Per-endpoint overrides keyed by "METHOD /path". */
  overrides?: EndpointSimConfig;
  /** Pre-generated responses; mainly for tests. Generated from the spec when omitted. */
  responses?: GeneratedResponse[];
}

/** Convert OpenAPI path templating `/x/{id}` into Fastify's `/:id` form. */
export function toFastifyPath(path: string): string {
  return path.replace(/\{([^}/]+)\}/g, ":$1");
}

/** Pick the default response to serve: prefer a 2xx, otherwise the first listed. */
function pickResponse(candidates: GeneratedResponse[]): GeneratedResponse | undefined {
  if (candidates.length === 0) return undefined;
  return candidates.find((r) => r.statusCode.trim().startsWith("2")) ?? candidates[0];
}

export function createMockServer(
  spec: ParsedSpec,
  options: MockServerOptions = {},
): FastifyInstance {
  const fastify = Fastify({ logger: false });
  const simulationEnabled = !!options.simulation && options.simulation.enabled !== false;
  const globalConfig: SimulationConfig = options.simulation ?? {};
  const overrides = options.overrides ?? {};

  const routes = generateRoutes(spec);
  const allResponses = options.responses ?? generateResponses(spec);
  const simulated = simulateResponses(allResponses, { ...globalConfig, enabled: simulationEnabled }, overrides);

  const byKey = new Map<string, typeof simulated>();
  for (const r of simulated) {
    const key = `${r.method.toLowerCase()} ${r.path}`;
    const list = byKey.get(key) ?? [];
    list.push(r);
    byKey.set(key, list);
  }

  const seen = new Set<string>();
  for (const route of routes) {
    const method = route.method.toLowerCase();
    if (!["get", "post", "put", "patch", "delete", "head", "options"].includes(method)) continue;
    const fastifyPath = toFastifyPath(route.path);
    const dedupeKey = `${method} ${fastifyPath}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const candidates = byKey.get(`${method} ${route.path}`) ?? [];
    const preferred = pickResponse(candidates);

    const handler = async (_req: FastifyRequest, reply: FastifyReply) => {
      const resp = preferred ?? {
        statusCode: "200",
        contentType: "application/json",
        body: {},
        simulateMs: 0,
        simulatedError: false,
      };
      const done = await applyLatency(resp as never);
      const status = Number.parseInt(String(done.statusCode), 10) || 200;
      const body = done.body;
      const contentType = String(done.contentType ?? "");
      if (status === 204 || body === null || body === undefined) {
        return reply.code(status).send("");
      }
      const isObject = typeof body === "object";
      const isJson =
        isObject ||
        contentType.includes("json") ||
        contentType === "" && typeof body === "object";
      if (isJson) {
        return reply.code(status).type("application/json").send(body as object);
      }
      return reply.code(status).type(contentType || "text/plain").send(String(body));
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (fastify as any)[method](fastifyPath, handler);
  }

  fastify.setNotFoundHandler((_req, reply) => {
    reply.code(404).send({ error: "Not Found", message: "No mock route matches this request" });
  });

  return fastify;
}
