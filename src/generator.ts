import { ParsedSpec } from "./parser";
import { faker } from "@faker-js/faker";

export interface GeneratedRoute {
  path: string;
  method: string;
  operationId?: string;
}

export interface GeneratedResponse {
  path: string;
  method: string;
  statusCode: string;
  contentType: string;
  body: unknown;
}

export function generateRoutes(spec: ParsedSpec): GeneratedRoute[] {
  return spec.paths.flatMap(p =>
    p.methods.map(m => ({ path: p.path, method: m.method, operationId: m.operationId })),
  );
}

function generateFallbackForSchema(schema: unknown, contentType: string): unknown {
  if (!schema || typeof schema !== "object") {
    return null;
  }
  const s = schema as Record<string, unknown>;
  const type = s.type as string;
  if (type === "string") {
    const format = s.format as string | undefined;
    if (format === "email") return faker.internet.email();
    if (format === "uri" || format === "url") return faker.internet.url();
    if (format === "date") return faker.date.past().toISOString();
    if (format === "uuid") return faker.string.uuid();
    return faker.lorem.word();
  }
  if (type === "integer" || type === "number") {
    return faker.number.int();
  }
  if (type === "boolean") {
    return faker.datatype.boolean();
  }
  if (type === "object") {
    const properties = s.properties as Record<string, unknown>;
    if (properties) {
      const result: Record<string, unknown> = {};
      for (const [key, propSchema] of Object.entries(properties)) {
        result[key] = generateFallbackForSchema(propSchema, contentType);
      }
      return result;
    }
    return {};
  }
  if (type === "array") {
    const items = s.items as unknown;
    if (items) {
      const result: unknown[] = [];
      for (let i = 0; i < faker.number.int({ min: 1, max: 3 }); i++) {
        result.push(generateFallbackForSchema(items, contentType));
      }
      return result;
    }
    return [];
  }
  return null;
}

export function generateResponses(
  spec: ParsedSpec,
): GeneratedResponse[] {
  return spec.paths.flatMap(p =>
    p.methods.flatMap(m =>
      Object.entries(m.responses ?? {}).flatMap(([code, resp]) => {
        const content = (resp as any)?.content ?? {};
        const entries = Object.entries(content);
        if (entries.length === 0) {
          return [{ path: p.path, method: m.method, statusCode: code, contentType: "", body: null }];
        }
        return entries.flatMap(([mime, media]) => {
          const ex = (media as any)?.examples; const k = ex ? Object.keys(ex)[0] : undefined; const example = (media as any)?.example ?? (k ? ex[k]?.value : undefined);
          const schema = (media as any)?.schema as unknown;
          const type = (media as any)?.type ?? mime;
          let body: unknown = example;
          if (body === null || body === undefined) {
            if (schema) {
              body = generateFallbackForSchema(schema, type);
            } else if (type.includes("json") || type.includes("xml") || type.includes("text")) {
              body = faker.lorem.paragraph();
            }
          }
          return [{
            path: p.path,
            method: m.method,
            statusCode: code,
            contentType: type ?? mime,
            body,
          }];
        });
      }),
    ),
  );
}