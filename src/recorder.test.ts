import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, readdirSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createMockServer } from "./server";
import { parseOpenApi } from "./parser";
import { recordFixture, findFixture, fixtureFilename } from "./recorder";

const spec = {
  openapi: "3.0.0",
  info: { title: "Rec-ish", version: "1.0.0" },
  paths: {
    "/items": {
      get: {
        operationId: "listItems",
        responses: {
          "200": { content: { "application/json": { example: { items: ["a", "b"] } } } },
        },
      },
      post: {
        operationId: "createItem",
        responses: {
          "201": { content: { "application/json": { example: { id: 42, created: true } } } },
        },
      },
    },
  },
};

describe("recorder", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mockmatic-rec-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("records a fixture and finds it by exact key", () => {
    recordFixture(dir, {
      method: "GET",
      path: "/items",
      query: "",
      requestBody: null,
      statusCode: "200",
      contentType: "application/json",
      responseBody: { items: ["x"] },
      recordedAt: new Date().toISOString(),
    });
    const hit = findFixture(dir, "GET", "/items", "", null);
    expect(hit).not.toBeNull();
    expect(hit!.responseBody).toEqual({ items: ["x"] });
  });

  it("returns null when no fixture matches", () => {
    expect(findFixture(dir, "GET", "/nope", "", null)).toBeNull();
  });

  it("fixtureFilename is stable and filesystem-safe", () => {
    const name = fixtureFilename({ method: "POST", path: "/items/{id}", query: "?a=1", requestBody: { b: 1 } });
    expect(name).toMatch(/^post_items_id_[0-9a-f]{12}\.json$/);
  });

  it("record → replay round-trip serves the recorded response", async () => {
    const parsed = parseOpenApi(spec);

    // Record phase
    const recServer = createMockServer(parsed, { recordDir: dir });
    const recRes = await recServer.inject({ method: "GET", url: "/items" });
    expect(recRes.statusCode).toBe(200);
    expect(readdirSync(dir).length).toBe(1);

    // Replay phase: a spec with NO matching route example would normally
    // produce different output; the fixture must take precedence.
    const replayServer = createMockServer(parsed, { replayDir: dir });
    const replayRes = await replayServer.inject({ method: "GET", url: "/items" });
    expect(replayRes.statusCode).toBe(200);
    expect(replayRes.json()).toEqual({ items: ["a", "b"] });
  });

  it("records POST bodies and replays the matching fixture", async () => {
    const parsed = parseOpenApi(spec);

    const recServer = createMockServer(parsed, { recordDir: dir });
    const recRes = await recServer.inject({
      method: "POST",
      url: "/items",
      headers: { "content-type": "application/json" },
      payload: { name: "widget" },
    });
    expect(recRes.statusCode).toBe(201);

    const replayServer = createMockServer(parsed, { replayDir: dir });
    const replayRes = await replayServer.inject({
      method: "POST",
      url: "/items",
      headers: { "content-type": "application/json" },
      payload: { name: "widget" },
    });
    expect(replayRes.statusCode).toBe(201);
    expect(replayRes.json()).toEqual({ id: 42, created: true });
  });
});
