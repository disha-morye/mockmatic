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

  it("generates schema-aware fallback for missing examples", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/users",
          methods: [
            {
              method: "get",
              operationId: "listUsers",
              responses: {
                "200": {
                  description: "OK",
                  content: {
                    "application/json": {
                      schema: { type: "array", items: { type: "object", properties: { id: { type: "integer" }, name: { type: "string" } } } },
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
    expect(responses[0].body).toBeInstanceOf(Array);
    const item = (responses[0].body as Record<string, unknown>[])[0];
    expect(typeof item.id).toBe("number");
    expect(typeof item.name).toBe("string");
  });

  it("generates fallback for string schema with email format", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/contact",
          methods: [
            {
              method: "post",
              operationId: "sendContact",
              responses: {
                "200": {
                  description: "OK",
                  content: {
                    "application/json": {
                      schema: { type: "string", format: "email" },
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
    const body = responses[0].body;
    expect(typeof body).toBe("string");
    expect(body).toMatch(/@/);
  });

  it("generates fallback for object with nested properties", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/profile",
          methods: [
            {
              method: "get",
              operationId: "getProfile",
              responses: {
                "200": {
                  description: "OK",
                  content: {
                    "application/json": {
                      schema: { type: "object", properties: { userId: { type: "integer" }, active: { type: "boolean" } } },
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
    const body = responses[0].body as Record<string, unknown>;
    expect(typeof body).toBe("object");
    expect(typeof body.userId).toBe("number");
    expect(typeof body.active).toBe("boolean");
  });

  it("generates fallback for array items", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/tags",
          methods: [
            {
              method: "get",
              operationId: "listTags",
              responses: {
                "200": {
                  description: "OK",
                  content: {
                    "application/json": {
                      schema: { type: "array", items: { type: "string" } },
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
    const body = responses[0].body as unknown[];
    expect(Array.isArray(body)).toBe(true);
    if (body && body.length > 0) {
      expect(typeof body[0]).toBe("string");
    }
  });

  it("generates fallback for status code without examples", () => {
    const spec = {
      title: "S",
      version: "1.0.0",
      paths: [
        {
          path: "/test",
          methods: [
            {
              method: "get",
              operationId: "getTest",
              responses: {
                "200": { description: "OK", content: {} },
                "404": { description: "Not Found", content: {} },
              },
            },
          ],
        },
      ],
      schemas: {},
    };
    const responses = generateResponses(spec as any);
    expect(responses.length).toBeGreaterThanOrEqual(2);
    responses.forEach(r => {
      expect(r.body).toBeNull();
    });
  });
});
