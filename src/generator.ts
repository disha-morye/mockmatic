import { ParsedSpec } from "./parser";
export function generateRoutes(spec: ParsedSpec) {
  return spec.paths.flatMap(p => p.methods.map(m => ({ path: p.path, method: m.method, operationId: m.operationId })));
}
