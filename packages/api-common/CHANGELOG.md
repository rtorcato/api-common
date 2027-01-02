# @rtorcato/api-common

## 1.2.0

### Minor Changes

- 4b5f792: Support Helmet 9 and Hono 5. The `helmet` peer range is now `^8.3.0 || ^9.0.0` and the `hono` peer range `^4.0.0 || ^5.0.0`, so existing Helmet 8 and Hono 4 installs keep working.
  
  On Hono 5, `@scalar/hono-api-reference` needs 0.12.31 or newer, and `c.req.json()` returns `unknown` until you pass it a type.
- 946c3ce: Security fix: the Express and Hono rate-limit adapters no longer count requests by a client-supplied forwarding header, which let a client get a fresh limit by changing it. Both also accept a new `keyGenerator` option.
  
  **Behaviour change, check your setup before upgrading.**
  
  - **Express** now counts by `req.ip`. Behind a reverse proxy, set `app.set('trust proxy', …)` to match your proxy chain, or every client shares one limit.
  - **Hono** now counts by the connection address from `@hono/node-server` and ignores `X-Forwarded-For` and `X-Real-IP`. Behind a reverse proxy, or on Cloudflare Workers, Bun, Deno or any other runtime, pass `keyGenerator`, or every client shares one limit.
- 18acb8b: Security hardening: the Express and Hono rate-limit adapters now count an IPv6 client by its `/64` prefix, so it can't get a fresh limit by moving to another of its addresses. IPv4 is unchanged. Devices that share a `/64`, such as those on one home or office network, now share a limit over IPv6.
  
  The new `ipv6Subnet` option changes the prefix length, and `false` restores one limit per address. It doesn't apply to your own `keyGenerator`; the new `ipKey` export from `@rtorcato/api-common/rate-limit` groups an address the same way there.

## 1.1.0

### Minor Changes

- f335e2a: Add `@rtorcato/api-common/health/fetch`: `livenessHandler()` and `readinessHandler(registry)` for Fetch API runtimes (Cloudflare Workers, Bun, Next.js route handlers, TanStack Start, srvx). Each takes a `Request` and returns a `Response`, with the same bodies and 200/503 mapping as the Express and Hono adapters. It needs no peer dependencies.

## 1.0.0

### Major Changes

- 3421943: First release of `@rtorcato/api-common`, which replaces the 37 `@rtorcato/api-*` packages. Each old package is now a subpath export: `@rtorcato/api-auth-express` becomes `@rtorcato/api-common/auth/express`, `@rtorcato/api-upload` becomes `@rtorcato/api-common/upload/express` and `@rtorcato/api-express-utils` becomes `@rtorcato/api-common/express-utils`. There is no root export.
  
  Every third-party library is now an optional peer dependency, and `@rtorcato/js-common` is the only dependency. Install the peers for the subpaths you use. `jsonwebtoken`, `cors`, `helmet`, `pino`, `dotenv`, `dotenv-expand`, `zod-error`, `supertest` and `zod` used to be installed for you by some packages. `zod` is needed by `config`, `logger`, `errors/express` and `errors/hono`.
  
  Requires Node.js `>=24`. This also carries the changes that were pending for the old packages: `@rtorcato/js-common` `^6.2.1`, and the `amqplib` peer range `^0.10.0 || ^2.0.0`, which accepts amqplib 2.x. The `@scalar/hono-api-reference` peer range now also accepts `^0.12.0`.
