import { describe, it, expect } from "vitest";
import { generateRoutes } from "./generator";

describe("route generator", () => {
  it("generates routes from parsed spec", () => {
    const spec = { title: "S", version: "1.0.0", paths: [{ path: "/foo", methods: [{ method: "get", operationId: "getFoo", responses: {}, requestBody: undefined, parameters: undefined, summary: undefined }] }], schemas: {} };
    const routes = generateRoutes(spec as any);
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe("/foo");
    expect(routes[0].method).toBe("get");
  });
});
