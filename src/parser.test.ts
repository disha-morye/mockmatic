import { describe, it, expect } from "vitest";
import { parseOpenApi } from "./parser";

describe("OpenAPI parser", () => {
  it("parses a minimal OpenAPI spec", () => {
    const spec = {
      openapi: "3.0.0",
      info: { title: "Test", version: "1.0.0" },
      paths: {
        "/foo": {
          get: { operationId: "listFoo", responses: { "200": { description: "OK" } } }
        }
      }
    };
    const parsed = parseOpenApi(spec);
    expect(parsed.title).toBe("Test");
    expect(parsed.version).toBe("1.0.0");
    expect(parsed.paths).toHaveLength(1);
    const path = parsed.paths[0];
    expect(path.path).toBe("/foo");
    expect(path.methods).toHaveLength(1);
    const method = path.methods[0];
    expect(method.method).toBe("get");
    expect(method.operationId).toBe("listFoo");
  });

  it("collects schemas from components", () => {
    const spec = {
      openapi: "3.0.0",
      info: { title: "Test", version: "1.0.0" },
      components: {
        schemas: {
          Foo: { type: "object", properties: { bar: { type: "string" } } }
        }
      }
    };
    const parsed = parseOpenApi(spec);
    expect(parsed.schemas).toHaveProperty("Foo");
    expect(parsed.schemas.Foo).toEqual({ type: "object", properties: { bar: { type: "string" } } });
  });
});
