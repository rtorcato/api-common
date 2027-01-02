---
'@rtorcato/api-common': minor
---

Security hardening: the Express and Hono rate-limit adapters now count an IPv6 client by its `/64` prefix, so it can't get a fresh limit by moving to another of its addresses. IPv4 is unchanged. Devices that share a `/64`, such as those on one home or office network, now share a limit over IPv6.

The new `ipv6Subnet` option changes the prefix length, and `false` restores one limit per address. It doesn't apply to your own `keyGenerator`; the new `ipKey` export from `@rtorcato/api-common/rate-limit` groups an address the same way there.
