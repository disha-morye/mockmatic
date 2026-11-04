import { describe, it, expect } from "vitest";
import { generateRoutes, generateResponses } from "./generator";

describe("route generator", () => {
  it("generates routes from parsed spec", () => {
    const spec = { title: "S", version: "1.0.0", paths: [{ path: "/foo", methods: [{ method: "get", operationId: "getFoo", responses: {}, requestBody: undefined, parameters: undefined, summary: undefined }] }], schemas: {} };
    const routes = generateRoutes(spec as any);
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe("/foo");
    expect(routes[0].method).toBe("get");
  });
});

describe("response generator", () => {
  it("generates example-based responses from response examples", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/items",
          methods: [
            {
              method: "post",
              operationId: "createItem",
              responses: {
                "201": {
                  description: "Created",
                  content: {
                    "application/json": {
                      example: { id: "abc123", name: "Widget" },
                    },
                  },
                },
              },
            },
          ],
        },
      ],
      schemas: {},
    };
    const responses = generateResponses(spec as any);
    expect(responses).toHaveLength(1);
    expect(responses[0].statusCode).toBe("201");
    expect(responses[0].contentType).toBe("application/json");
    expect(responses[0].body).toEqual({ id: "abc123", name: "Widget" });
  });

  it("generates fallback responses for status codes without examples", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/items/{id}",
          methods: [
            {
              method: "get",
              operationId: "getItem",
              responses: {
                "404": { description: "Not Found" },
                "200": { description: "OK", content: {} },
              },
            },
          ],
        },
      ],
      schemas: {},
    };
    const responses = generateResponses(spec as any);
    expect(responses).toHaveLength(2);
    expect(responses.map((r) => r.statusCode).sort()).toEqual(["200", "404"]);
    expect(responses.every((r) => r.body === null)).toBe(true);
  });
});
