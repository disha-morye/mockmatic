# MockMatic — OpenAPI mock server generator

Domain: DevTools / API | Stack: Node.js, TypeScript, Fastify

## Progress
- [x] M1: scaffold (TS, vitest), OpenAPI parser module (paths, methods, schemas)
- [x] M2: route generation + example-based responses
- [x] M3: schema-aware faker fallbacks when examples missing
- [x] M4: simulation controls (latency ranges, error rate, per-endpoint config)
- [x] M5: CLI (`mockmatic serve spec.yaml --port`) with watch mode on spec changes
- [x] M6: request recording to fixtures (record → replay round-trip)
|- [x] M7: test suite green (parser, generator, server integration tests)
- [ ] M8: README with sample spec, LICENSE, tag v1.0.0

## Recording & replaying fixtures

```bash
# Record every request/response pair into ./fixtures
mockmatic serve spec.json --record ./fixtures

# Replay: serve recorded fixtures instead of generated responses
mockmatic serve spec.json --replay ./fixtures
```

Fixtures are stored as JSON files keyed by method, path, query string and a
hash of the request body. On replay, the exact fixture match is served; if
none exists, the newest fixture for the same method+path is used. Recorded
fixtures take precedence over generated/example responses.