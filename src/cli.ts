#!/usr/bin/env node
import { readFileSync, watch } from "node:fs";
import { resolve } from "node:path";
import { createMockServer } from "./server";
import { loadSpec } from "./parser";
import type { FastifyInstance } from "fastify";
import { SimulationConfig, EndpointSimConfig } from "./simulation";

interface ServeOptions {
  specPath: string;
  port: number;
  watch: boolean;
  simulation?: SimulationConfig;
  overrides?: EndpointSimConfig;
  recordDir?: string;
  replayDir?: string;
}

function printHelp(): void {
  console.log(`
Usage:
  node dist/cli.js serve <spec-file> [--port PORT] [--watch] [--config CONFIG] [--overrides OVERRIDES] [--record DIR] [--replay DIR]

  <spec-file>   Path to OpenAPI spec file (JSON)
  --port        Port to listen on (default: 3000)
  --watch       Reload the mock server when the spec file changes
  --config      JSON file with global simulation settings
  --overrides   JSON file with per-endpoint overrides keyed by "METHOD /path"
  --record DIR  Record request/response fixtures into DIR
  --replay DIR  Serve recorded fixtures from DIR (takes precedence over generated responses)
`);
}

function parseArgs(argv: string[]): ServeOptions | null {
  const options: ServeOptions = {
    specPath: "./spec.json",
    port: 3000,
    watch: false,
  };
  const args = argv[0] === "serve" ? argv.slice(1) : argv;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else if (arg === "--port" && i + 1 < args.length) {
      options.port = Number(args[++i]);
    } else if (arg === "--watch") {
      options.watch = true;
    } else if (arg === "--config" && i + 1 < args.length) {
      options.simulation = JSON.parse(readFileSync(resolve(args[++i]), "utf-8"));
    } else if (arg === "--overrides" && i + 1 < args.length) {
      options.overrides = JSON.parse(readFileSync(resolve(args[++i]), "utf-8"));
    } else if (arg === "--record" && i + 1 < args.length) {
      options.recordDir = resolve(args[++i]);
    } else if (arg === "--replay" && i + 1 < args.length) {
      options.replayDir = resolve(args[++i]);
    } else if (!arg.startsWith("-")) {
      options.specPath = resolve(arg);
    } else {
      console.error(`Unknown flag: ${arg}`);
      return null;
    }
  }

  if (!Number.isFinite(options.port)) {
    console.error("Invalid --port value");
    return null;
  }
  return options;
}

async function listen(server: FastifyInstance, port: number): Promise<void> {
  const address = await server.listen({ port });
  console.log(`MockMatic server listening at ${address}`);
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts) process.exit(1);

  const specPath = resolve(opts.specPath);
  let parsed = loadSpec(specPath);

  const build = () =>
    createMockServer(parsed, {
      simulation: opts.simulation,
      overrides: opts.overrides,
      recordDir: opts.recordDir,
      replayDir: opts.replayDir,
    });

  let server = build();
  await listen(server, opts.port);

  if (opts.watch) {
    let reloading = false;
    watch(specPath, { persistent: true }, async () => {
      if (reloading) return;
      reloading = true;
      try {
        parsed = loadSpec(specPath);
        await server.close();
        server = build();
        await listen(server, opts.port);
        console.log("Spec reloaded");
      } catch (err) {
        console.error(`Reload failed (old server still active where possible): ${(err as Error).message}`);
      } finally {
        reloading = false;
      }
    });
    console.log(`Watching ${specPath} for changes`);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
