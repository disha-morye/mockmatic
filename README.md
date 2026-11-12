# MockMatic — OpenAPI mock server generator

Domain: DevTools / API | Stack: Node.js, TypeScript, Fastify

## Progress

- [x] M1: scaffold (TS, vitest), OpenAPI parser module (paths, methods, schemas)
- [x] M2: route generation + example-based responses
- [x] M3: schema-aware faker fallbacks when examples missing
- [x] M4: simulation controls (latency ranges, error rate, per-endpoint config)
- [x] M5: CLI (`mockmatic serve spec.yaml --port`) with watch mode on spec changes
- [x] M6: request recording to fixtures (record → replay round-trip)
- [x] M7: test suite green (parser, generator, server integration tests)
- [x] M8: README with sample spec, LICENSE, tag v1.0.0

## Install

```bash
# Build from source
git clone https://github.com/disha-morye/mockmatic.git
cd mockmatic
npm install
npm run build

# Run the mock server with your own OpenAPI spec
node dist/cli.js serve path/to/spec.json --port 3000
```

## Usage

```bash
# Start mock server with example responses from spec
mockmatic serve sample-spec.json --port 3000

# With per-endpoint simulation (latency + error rate)
mockmatic serve sample-spec.json --config sim.json --overrides overrides.json

# Watch mode: reload automatically when spec changes
mockmatic serve sample-spec.json --watch

# Record / replay fixtures
mockmatic serve sample-spec.json --record ./fixtures
mockmatic serve sample-spec.json --replay ./fixtures
```

## Architecture

```
OpenAPI spec ──────► loadSpec() ──────► generateRoutes() ──────► Fastify server
                                                    │
                                                    ▼
                                    Simulation config (latency, error rate)
                                    Record / replay fixtures (fixtures folder)
```

1. **Parser** (`src/parser.ts`): reads OpenAPI 3.x JSON, extracts paths/methods/schemas.
2. **Generator** (`src/generator.ts`): builds route handlers serving example-based responses, with schema-aware faker fallbacks.
3. **Simulation** (`src/simulation.ts`): applies per-endpoint latency ranges and error-rate overrides.
4. **Recorder** (`src/recorder.ts`): keyed fixture storage keyed by method+path+query+body-hash.
5. **Server** (`src/server.ts`): Fastify instance exposing generated routes; record/replay toggles.
6. **CLI** (`src/cli.ts`): `mockmatic serve <spec> --port N` plus `--watch`, `--config`, `--overrides`, `--record`, `--replay`.

## Demo

Recorded fixture round-trip with the sample spec:

```bash
# Record responses
mockmatic serve sample-spec.json --record ./fixtures

# Then replay recorded fixtures (precedence over generated responses)
mockmatic serve sample-spec.json --replay ./fixtures
```

Example fixtures:

```json
// GET /pets
{"id":1,"name":"Fido","type":"dog"}

// GET /pets/1
{"id":1,"name":"Fido","type":"dog"}
```

## Recording & replaying fixtures

Fixtures are stored as JSON files keyed by method, path, query string and a hash of the request body. On replay, the exact fixture match is served; if none exists, the newest fixture for the same method+path is used. Recorded fixtures take precedence over generated/example responses.
