---
'@rtorcato/api-common': minor
---

Security fix: the Express and Hono rate-limit adapters no longer count requests by a client-supplied forwarding header, which let a client get a fresh limit by changing it. Both also accept a new `keyGenerator` option.

**Behaviour change, check your setup before upgrading.**

- **Express** now counts by `req.ip`. Behind a reverse proxy, set `app.set('trust proxy', …)` to match your proxy chain, or every client shares one limit.
- **Hono** now counts by the connection address from `@hono/node-server` and ignores `X-Forwarded-For` and `X-Real-IP`. Behind a reverse proxy, or on Cloudflare Workers, Bun, Deno or any other runtime, pass `keyGenerator`, or every client shares one limit.
