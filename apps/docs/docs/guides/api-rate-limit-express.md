---
title: api-rate-limit-express
description: Express middleware for the api-rate-limit sliding-window limiter.
---

`@rtorcato/api-common/rate-limit/express` is the Express adapter for
[api-rate-limit](./api-rate-limit.md). It applies a sliding-window limit per client
and responds `429` when the limit is exceeded.

## Install

```bash
pnpm add @rtorcato/api-common express
```

`express` is a peer dependency — you bring your own version.

## Usage

Pass a `store` — `memoryStore()` for a single process, or [`redisStore()`](./api-rate-limit-redis.md)
to share limits across instances.

```ts
import { memoryStore } from '@rtorcato/api-common/rate-limit'
import { rateLimitMiddleware } from '@rtorcato/api-common/rate-limit/express'

app.use(rateLimitMiddleware({
  requests: 100,     // max requests per key
  windowMs: 60_000,  // sliding window: 1 minute
  store: memoryStore(),
}))
```

When the limit is exceeded it responds `429` with the standard error envelope
`{ error: 'TooManyRequestsError', code: 'too_many_requests', message }` from
[api-errors](./api-errors.md).

## What requests are counted by

The default key is `req.ip`, which is the connection's address. `X-Forwarded-For`
is ignored, because any client can send it.

Behind a reverse proxy or load balancer the connection comes from the proxy, so
all clients share one limit until you tell Express which proxies to trust:

```ts
app.set('trust proxy', 1) // the number of proxies in front of the app
```

Match your real setup. With too high a number, or `true`, clients can choose their
own key again. See [Express behind proxies](https://expressjs.com/en/guide/behind-proxies.html).

To count by something else, pass `keyGenerator`. It returns a string, or a promise
of one. This counts signed-in users by account, and needs
[`authMiddleware`](./api-auth-express.md) to run first:

```ts
app.use(rateLimitMiddleware({
  requests: 100,
  windowMs: 60_000,
  store: memoryStore(),
  keyGenerator: (req) => req.user?.sub ?? req.ip ?? 'unknown',
}))
```

Only use values your server verified, or headers a proxy you control overwrites.

## Per-route limits

Apply a tighter limit to specific routes instead of globally:

```ts
const authLimiter = rateLimitMiddleware({ requests: 10, windowMs: 60_000, store: memoryStore() })
app.use('/auth', authLimiter)
```

## Related

- [api-rate-limit](./api-rate-limit.md) — framework-agnostic core (stores, limits, sliding window)
- [api-rate-limit-redis](./api-rate-limit-redis.md) — Redis store for limits shared across instances
- [api-rate-limit-hono](./api-rate-limit-hono.md) — the Hono adapter
