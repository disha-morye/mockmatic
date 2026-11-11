import { GeneratedResponse } from "./generator";

export interface SimulationConfig {
  /** Fixed latency in milliseconds applied to every response. */
  latencyMs?: number;
  /** Random latency drawn uniformly from [min, max] in milliseconds. */
  latencyRange?: [number, number];
  /** 0–1 probability of returning an error response instead of the generated body. */
  errorRate?: number;
  /** Status code returned when the simulated error fires (default "503"). */
  errorStatus?: string;
  /** When false, simulation is a no-op and responses pass through unchanged. */
  enabled?: boolean;
}

/** Per-endpoint override keyed by "METHOD PATH" (case-insensitive). */
export type EndpointSimConfig = Record<string, SimulationConfig>;

export interface SimulatedResponse extends GeneratedResponse {
  /** Milliseconds the server should wait before responding. */
  simulateMs: number;
  /** True when the error-rate simulation fired and this is an error response. */
  simulatedError: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pickLatency(cfg: SimulationConfig): number {
  if (cfg.latencyMs != null) return cfg.latencyMs;
  if (cfg.latencyRange) {
    const [min, max] = cfg.latencyRange;
    if (max <= min) return min;
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }
  return 0;
}

function shouldError(cfg: SimulationConfig): boolean {
  const rate = cfg.errorRate;
  if (!rate || rate <= 0) return false;
  if (rate >= 1) return true;
  return Math.random() < rate;
}

/**
 * Apply simulation controls to a set of generated responses.
 *
 * - latency: sleeps before returning each response (await in server code)
 * - errorRate: with the given probability, replaces the body with an error
 *   payload and bumps the status code to `errorStatus` (default 503)
 * - per-endpoint overrides: keyed by "METHOD PATH", merged over the global config
 *
 * When `enabled` is false (or unset), responses are returned untouched with
 * simulateMs = 0 and simulatedError = false.
 */
export function simulateResponses(
  responses: GeneratedResponse[],
  config: SimulationConfig = {},
  overrides: EndpointSimConfig = {},
): SimulatedResponse[] {
  if (config.enabled === false) {
    return responses.map((r) => ({ ...r, simulateMs: 0, simulatedError: false }));
  }

  return responses.map((r) => {
    const key = `${r.method} ${r.path}`.toLowerCase();
    const override = overrides[key];
    const merged: SimulationConfig = { ...config, ...(override ?? {}) };

    const latency = pickLatency(merged);
    const errored = shouldError(merged);

    if (!errored) {
      return { ...r, simulateMs: latency, simulatedError: false };
    }

    const errorStatus = merged.errorStatus ?? "503";
    const errorBody = {
      error: true,
      status: Number(errorStatus),
      message: "Simulated error",
      path: r.path,
      method: r.method,
    };
    return {
      ...r,
      statusCode: String(errorStatus),
      contentType: "application/json",
      body: errorBody,
      simulateMs: latency,
      simulatedError: true,
    };
  });
}

/** Resolve the effective config for one route (global merged with any override). */
export function resolveConfig(
  method: string,
  path: string,
  config: SimulationConfig = {},
  overrides: EndpointSimConfig = {},
): SimulationConfig {
  const key = `${method} ${path}`.toLowerCase();
  return { ...config, ...(overrides[key] ?? {}) };
}

/** Sleep for the configured latency, then return the response. */
export async function applyLatency(response: SimulatedResponse): Promise<SimulatedResponse> {
  if (response.simulateMs > 0) await sleep(response.simulateMs);
  return response;
}