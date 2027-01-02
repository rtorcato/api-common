---
title: api-rate-limit-hono
description: Hono middleware for the api-rate-limit sliding-window limiter.
---

`@rtorcato/api-common/rate-limit/hono` is the Hono adapter for
[api-rate-limit](./api-rate-limit.md). It applies a sliding-window limit per client
and responds `429` when the limit is exceeded.

## Install

```bash
pnpm add @rtorcato/api-common hono
```

`hono` is a peer dependency (`^4 || ^5`) — you bring your own version.

## Usage

Pass a `store` — `memoryStore()` for a single process, or [`redisStore()`](./api-rate-limit-redis.md)
to share limits across instances.

```ts
import { memoryStore } from '@rtorcato/api-common/rate-limit'
import { rateLimitMiddleware } from '@rtorcato/api-common/rate-limit/hono'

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

The default key is the connection's address, as `@hono/node-server` reports it.
`X-Forwarded-For` and `X-Real-IP` are ignored, because any client can send them.

An IPv6 client usually holds a whole `/64` and can move between its addresses, so
the default key keeps only the first 64 bits of an IPv6 address. IPv4 is counted
by the full address. Change the prefix with `ipv6Subnet`: a smaller number such as
`56` groups more addresses together, and `false` counts each one on its own.
Devices on one network usually share a `/64`, so over IPv6 they share a limit.

Pass `keyGenerator` if either of these is true, or all clients share one limit:

- The app is behind a reverse proxy or load balancer (the connection comes from the
  proxy).
- The app runs somewhere other than `@hono/node-server`, such as Cloudflare Workers,
  Bun or Deno. There is no address to read, so the key is `'unknown'`.

`keyGenerator` gets the Hono context and returns a string, or a promise of one.
`ipv6Subnet` only shapes the default key, so pass an address through `ipKey` to
group IPv6 the same way:

```ts
import { ipKey } from '@rtorcato/api-common/rate-limit'

// One reverse proxy that appends to X-Forwarded-For: take the last entry,
// not the first, which the client controls.
app.use(rateLimitMiddleware({
  requests: 100,
  windowMs: 60_000,
  store: memoryStore(),
  keyGenerator: (c) => ipKey(c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim() ?? 'unknown'),
}))

// Cloudflare Workers: Cloudflare sets this header itself.
keyGenerator: (c) => ipKey(c.req.header('cf-connecting-ip') ?? 'unknown')

// Bun or Deno: use the getConnInfo helper from your runtime's Hono adapter.
keyGenerator: (c) => ipKey(getConnInfo(c).remote.address ?? 'unknown')
```

Only read a header that your own proxy or platform sets. If clients can reach the
app without going through it, they can send the header themselves.

## Per-route limits

```ts
app.use('/auth/*', rateLimitMiddleware({ requests: 10, windowMs: 60_000, store: memoryStore() }))
```

## Related

- [api-rate-limit](./api-rate-limit.md) — framework-agnostic core (stores, limits, sliding window)
- [api-rate-limit-redis](./api-rate-limit-redis.md) — Redis store for limits shared across instances
- [api-rate-limit-express](./api-rate-limit-express.md) — the Express adapter
