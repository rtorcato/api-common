---
'@rtorcato/api-common': minor
---

Support Helmet 9 and Hono 5. The `helmet` peer range is now `^8.3.0 || ^9.0.0` and the `hono` peer range `^4.0.0 || ^5.0.0`, so existing Helmet 8 and Hono 4 installs keep working.

On Hono 5, `@scalar/hono-api-reference` needs 0.12.31 or newer, and `c.req.json()` returns `unknown` until you pass it a type.
