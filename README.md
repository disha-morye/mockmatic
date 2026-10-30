# MockMatic — OpenAPI mock server generator

Domain: DevTools / API | Stack: Node.js, TypeScript, Fastify

## Progress
- [x] M1: scaffold (TS, vitest), OpenAPI parser module (paths, methods, schemas)
- [ ] M2: route generation + example-based responses
- [ ] M3: schema-aware faker fallbacks when examples missing
- [ ] M4: simulation controls (latency ranges, error rate, per-endpoint config)
- [ ] M5: CLI (`mockmatic serve spec.yaml --port`) with watch mode on spec changes
- [ ] M6: request recording to fixtures (record → replay round-trip)
- [ ] M7: test suite green (parser, generator, server integration tests)
- [ ] M8: README with sample spec, LICENSE, tag v1.0.0
