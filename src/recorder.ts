import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface FixtureEntry {
  method: string;
  /** Pathname only (no query string). */
  path: string;
  /** Raw query string including leading "?" (empty when absent). */
  query: string;
  /** Parsed request body, or null when the request had no body. */
  requestBody: unknown;
  statusCode: string;
  contentType: string;
  responseBody: unknown;
  recordedAt: string;
}

function stableStringify(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value !== "object") return String(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`)
    .join(",")}}`;
}

export function fixtureKey(method: string, path: string, query: string, body: unknown): string {
  return `${method.toLowerCase()} ${path} ${query}\n${stableStringify(body)}`;
}

function slug(path: string): string {
  const s = path.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return s.length > 0 ? s.slice(0, 80) : "root";
}

export function fixtureFilename(entry: Pick<FixtureEntry, "method" | "path" | "query" | "requestBody">): string {
  const hash = createHash("sha1")
    .update(fixtureKey(entry.method, entry.path, entry.query, entry.requestBody))
    .digest("hex")
    .slice(0, 12);
  return `${entry.method.toLowerCase()}_${slug(entry.path)}_${hash}.json`;
}

/** Persist a fixture entry to `dir` (created if missing). Returns the file path. */
export function recordFixture(dir: string, entry: FixtureEntry): string {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, fixtureFilename(entry));
  writeFileSync(file, JSON.stringify(entry, null, 2) + "\n", "utf-8");
  return file;
}

/**
 * Look up a recorded fixture for (method, path, query, body).
 * Falls back to the most recent fixture matching method+path when no
 * body-specific match exists, so replay survives minor request drift.
 */
export function findFixture(
  dir: string,
  method: string,
  path: string,
  query: string,
  body: unknown,
): FixtureEntry | null {
  let files: string[];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith(".json"));
  } catch {
    return null;
  }
  const exactName = fixtureFilename({ method, path, query, requestBody: body });
  const candidates = [exactName, ...files.filter((f) => f.startsWith(`${method.toLowerCase()}_${slug(path)}_`))];
  for (const name of candidates) {
    try {
      const entry = JSON.parse(readFileSync(join(dir, name), "utf-8")) as FixtureEntry;
      if (entry && entry.method?.toLowerCase() === method.toLowerCase() && entry.path === path) {
        return entry;
      }
    } catch {
      // skip unreadable/corrupt fixture files
    }
  }
  return null;
}
