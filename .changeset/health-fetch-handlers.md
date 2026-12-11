---
"@rtorcato/api-common": minor
---

Add `@rtorcato/api-common/health/fetch`: `livenessHandler()` and `readinessHandler(registry)` for Fetch API runtimes (Cloudflare Workers, Bun, Next.js route handlers, TanStack Start, srvx). Each takes a `Request` and returns a `Response`, with the same bodies and 200/503 mapping as the Express and Hono adapters. It needs no peer dependencies.
