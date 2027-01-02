import { TooManyRequestsError, toErrorResponse } from '../../errors/index.js'
import { createRateLimiter, type RateLimiterOptions } from '../index.js'
import { assertIPv6Subnet, ipKey } from '../ip.js'
import type { Context, MiddlewareHandler } from 'hono'
import type { ContentfulStatusCode } from 'hono/utils/http-status'

export interface HonoRateLimiterOptions extends RateLimiterOptions {
	/**
	 * Pick the key a request is counted under (user ID, API key, trusted proxy
	 * header, …). Defaults to the connection's address on `@hono/node-server`.
	 * Only read headers here that a proxy you control sets; clients can send any
	 * value.
	 */
	keyGenerator?: (c: Context) => string | Promise<string>
	/**
	 * How many leading bits of an IPv6 address the default key keeps, 1 to 128.
	 * One client usually holds a whole `/64`, so that is the default. `false`
	 * counts every address on its own. IPv4 is not affected, and neither is a
	 * `keyGenerator` of your own; use `ipKey` there.
	 */
	ipv6Subnet?: number | false
}

interface NodeBindings {
	incoming?: { socket?: { remoteAddress?: string } }
}

// Read structurally so this adapter needs no `@hono/node-server` dependency; the
// lookup mirrors its `getConnInfo`. Other runtimes have no socket here.
function clientAddress(c: Context): string {
	const env = c.env as (NodeBindings & { server?: NodeBindings }) | undefined
	const bindings = env?.server ?? env
	return bindings?.incoming?.socket?.remoteAddress ?? 'unknown'
}

/**
 * Hono middleware that applies a sliding-window rate limit.
 *
 * Keys on the connection's address (IPv6 cut to its `ipv6Subnet` prefix), never
 * on request headers. Behind a reverse
 * proxy that is the proxy's address, and on runtimes other than
 * `@hono/node-server` there is none, so every client shares the `'unknown'` key.
 * Pass `keyGenerator` in both cases.
 * Responds `429` with the standard error envelope
 * `{ error: 'TooManyRequestsError', code: 'too_many_requests', message }` from
 * `@rtorcato/api-common/errors`, so clients parse it like any other error.
 */
export function rateLimitMiddleware({
	ipv6Subnet = 64,
	keyGenerator = (c) => ipKey(clientAddress(c), ipv6Subnet),
	...options
}: HonoRateLimiterOptions): MiddlewareHandler {
	assertIPv6Subnet(ipv6Subnet)
	const limiter = createRateLimiter(options)
	return async (c, next) => {
		const result = await limiter.check(await keyGenerator(c))
		if (!result.allowed) {
			const err = new TooManyRequestsError()
			return c.json(toErrorResponse(err), err.status as ContentfulStatusCode)
		}
		return next()
	}
}
