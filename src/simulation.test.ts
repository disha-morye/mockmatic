import { describe, it, expect } from "vitest";
import { parseOpenApi } from "./parser";
import { simulateResponses, resolveConfig, SimulationConfig, EndpointSimConfig } from "./simulation";

describe("simulation module", () => {
  it("simulateResponses applies latency correctly", () => {
    const responses = [
      { path: "/a", method: "GET", statusCode: "200", contentType: "application/json", body: {} },
    ];
    const config: SimulationConfig = { latencyRange: [10, 20] };
    const result = simulateResponses(responses, config);
    expect(result[0].simulateMs).toBeGreaterThanOrEqual(10);
    expect(result[0].simulateMs).toBeLessThanOrEqual(20);
    expect(result[0].simulatedError).toBe(false);
  });

  it("simulateResponses applies error simulation", () => {
    const responses = [
      { path: "/a", method: "GET", statusCode: "200", contentType: "application/json", body: {} },
    ];
    // Deterministic: 100% error rate forces an error response.
    const config: SimulationConfig = { errorRate: 1.0, errorStatus: "429" };
    const result = simulateResponses(responses, config);
    expect(result[0].simulatedError).toBe(true);
    expect(result[0].statusCode).toBe("429");
  });

  it("per-endpoint overrides work", () => {
    const responses = [
      { path: "/a", method: "GET", statusCode: "200", contentType: "application/json", body: {} },
      { path: "/b", method: "GET", statusCode: "200", contentType: "application/json", body: {} },
    ];
    const config: SimulationConfig = { latencyRange: [5, 15] };
    const overrides: EndpointSimConfig = {
      "get /b": { errorRate: 1.0, errorStatus: "404" },
    };
    const result = simulateResponses(responses, config, overrides);
    expect(result[0].simulatedError).toBe(false);
    expect(result[1].simulatedError).toBe(true);
    expect(result[1].statusCode).toBe("404");
  });

  it("enabled=false disables simulation", () => {
    const responses = [
      { path: "/a", method: "GET", statusCode: "200", contentType: "application/json", body: {} },
    ];
    const config: SimulationConfig = { latencyRange: [10, 20], errorRate: 0.5, enabled: false };
    const result = simulateResponses(responses, config);
    expect(result[0].simulateMs).toBe(0);
    expect(result[0].simulatedError).toBe(false);
  });

  it("resolveConfig merges global config with endpoint override", () => {
    const global: SimulationConfig = { latencyRange: [5, 15], errorRate: 0.1 };
    const overrides: EndpointSimConfig = { "get /b": { latencyMs: 100 } };
    const resolved = resolveConfig("get", "/b", global, overrides);
    expect(resolved.latencyMs).toBe(100);
    expect(resolved.errorRate).toBe(0.1);
  });
});