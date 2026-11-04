import { ParsedSpec } from "./parser";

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
          const type = media?.type ?? mime;
          return [
            {
              path: p.path,
              method: m.method,
              statusCode: code,
              contentType: type ?? mime,
              body: example ?? null,
            },
          ];
        });
      }),
    ),
  );
}