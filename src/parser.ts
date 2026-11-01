import { readFileSync } from "node:fs";

export interface ParsedSpec {
  title: string;
  version: string;
  paths: { path: string; methods: Array<{ method: string; operationId?: string; summary?: string; responses: Record<string, unknown>; requestBody?: unknown; parameters?: unknown }> }[];
  schemas: Record<string, unknown>;
}

export function parseOpenApi(spec: unknown): ParsedSpec {
  if (!spec || typeof spec !== "object") throw new Error("OpenAPI spec must be an object");
  const root = spec as Record<string, unknown>;
  const info = (root.info as Record<string, unknown>) ?? {};
  const pathsRaw = (root.paths as Record<string, unknown>) ?? {};
  const schemas: Record<string, unknown> = {};
  const paths = [];

  for (const [pathStr, methodsObj] of Object.entries(pathsRaw)) {
    const methods = [];
    for (const [method, opObj] of Object.entries(methodsObj as Record<string, unknown>)) {
      if (!opObj || typeof opObj !== "object") continue;
      const op = opObj as Record<string, unknown>;
      methods.push({ method, operationId: op.operationId as string | undefined, summary: op.summary as string | undefined, responses: op.responses as Record<string, unknown>, requestBody: op.requestBody, parameters: op.parameters });
    }
    if (methods.length) paths.push({ path: pathStr, methods });
  }

  const components = (root.components as Record<string, unknown>) ?? {};
  const componentSchemas = (components.schemas as Record<string, unknown>) ?? {};
  Object.assign(schemas, componentSchemas);

  return { title: String(info.title ?? "Untitled"), version: String(info.version ?? "0.0.0"), paths, schemas };
}

export function loadSpec(filePath: string): ParsedSpec {
  const raw = readFileSync(filePath, "utf-8");
  let data: unknown = JSON.parse(raw);
  return parseOpenApi(data);
}
