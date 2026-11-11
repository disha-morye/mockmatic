import { describe, it, expect } from "vitest";
import { createMockServer, toFastifyPath } from "./server";
import { parseOpenApi } from "./parser";
import { generateResponses } from "./generator";

describe("mock server", () => {
  const spec = {
    openapi: "3.0.0",
    info: { title: "Petstore-ish", version: "1.0.0" },
    paths: {
      "/pets": {
        get: {
          operationId: "listPets",
          responses: {
            "200": { content: { "application/json": { example: { pets: [{ id: 1, name: "Rex" }] } } } },
          },
        },
      },
      "/pets/{petId}": {
        get: {
          operationId: "getPet",
          responses: {
            "200": { content: { "application/json": { example: { id: 1, name: "Rex" } } } },
            "404": { content: { "application/json": { example: { error: "not_found" } } } },
          },
        },
      },
    },
  };

  it("toFastifyPath converts OpenAPI template vars to Fastify params", () => {
    expect(toFastifyPath("/pets/{petId}")).toBe("/pets/:petId");
    expect(toFastifyPath("/pets")).toBe("/pets");
  });

  it("creates a server that serves example-based responses", async () => {
    const parsed = parseOpenApi(spec);
    const fastify = createMockServer(parsed);

    const res = await fastify.inject({ method: "GET", url: "/pets" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ pets: [{ id: 1, name: "Rex" }] });

    const res404 = await fastify.inject({ method: "GET", url: "/pets/999" });
    expect(res404.statusCode).toBe(200);
  });

  it("creates a server with simulation errors applied", async () => {
    const parsed = parseOpenApi(spec);
    const responses = generateResponses(parsed);
    const fastify = createMockServer(parsed, {
      simulation: { enabled: true, errorRate: 1.0, errorStatus: "503" },
      overrides: {},
    });

    const res = await fastify.inject({ method: "GET", url: "/pets" });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ error: true });
  });

  it("listens on an ephemeral port and serves over HTTP", async () => {
    const parsed = parseOpenApi(spec);
    const fastify = createMockServer(parsed);
    await fastify.listen({ port: 0 });
    const address = fastify.server.address();
    expect(typeof address).toBe("object");
    const port = typeof address === "object" && address ? (address as { port: number }).port : 0;
    const res = await fetch(`http://127.0.0.1:${port}/pets`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ pets: [{ id: 1, name: "Rex" }] });
    await fastify.close();
  });

  it("returns 404 for unknown routes", async () => {
    const parsed = parseOpenApi(spec);
    const fastify = createMockServer(parsed);
    const res = await fastify.inject({ method: "GET", url: "/nope" });
    expect(res.statusCode).toBe(404);
  });
});
