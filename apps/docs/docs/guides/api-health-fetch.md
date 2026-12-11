---
title: api-health-fetch
description: Fetch API (Request/Response) liveness/readiness probe handlers for @rtorcato/api-common/health.
---

`@rtorcato/api-common/health/fetch` provides ready-made liveness and readiness handlers for runtimes built on the web `Request`/`Response` API: TanStack Start, Next.js route handlers, Cloudflare Workers, Bun and srvx. They are backed by an [`@rtorcato/api-common/health`](./api-health.md) registry and need no peer dependencies.

## Install

```bash
pnpm add @rtorcato/api-common
```

## Usage

```ts
import { createHealthRegistry } from '@rtorcato/api-common/health'
import { livenessHandler, readinessHandler } from '@rtorcato/api-common/health/fetch'

const health = createHealthRegistry()
health.register('db', async () => { await db.query('SELECT 1') })

const liveness = livenessHandler()          // always 200
const readiness = readinessHandler(health)  // 200 all-pass, 503 any-fail
```

Wire the handlers into your runtime's routing. In a Next.js route handler, for example:

```ts
// app/healthz/route.ts
import { livenessHandler } from '@rtorcato/api-common/health/fetch'

export const GET = livenessHandler()
```

```ts
// Cloudflare Workers / Bun
export default {
  fetch(req: Request) {
    const { pathname } = new URL(req.url)
    if (pathname === '/healthz') return liveness(req)
    if (pathname === '/readyz') return readiness(req)
    return new Response('Not found', { status: 404 })
  },
}
```

- `livenessHandler()` returns `(req: Request) => Response`. It always responds `200 { "status": "healthy" }` and runs no checks.
- `readinessHandler(registry)` returns `(req: Request) => Promise<Response>`. It runs the registry's checks and responds `200` when all pass or `503` when any fail, with the full report as the JSON body.

The status codes and bodies match the [Express](./api-health-express.md) and [Hono](./api-health-hono.md) adapters.

See the [api-health guide](./api-health.md) for registering checks and the liveness-vs-readiness rationale.
