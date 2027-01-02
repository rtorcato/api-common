import { TooManyRequestsError, toErrorResponse } from '../../errors/index.js'
import { createRateLimiter, type RateLimiterOptions } from '../index.js'
import { assertIPv6Subnet, ipKey } from '../ip.js'
import type { Request, RequestHandler } from 'express'

export interface ExpressRateLimiterOptions extends RateLimiterOptions {
	/**
	 * Pick the key a request is counted under (user ID, API key, trusted proxy
	 * header, …). Defaults to `req.ip`, then the socket address. Only read
	 * headers here that a proxy you control sets; clients can send any value.
	 */
	keyGenerator?: (req: Request) => string | Promise<string>
	/**
	 * How many leading bits of an IPv6 address the default key keeps, 1 to 128.
	 * One client usually holds a whole `/64`, so that is the default. `false`
	 * counts every address on its own. IPv4 is not affected, and neither is a
	 * `keyGenerator` of your own; use `ipKey` there.
	 */
	ipv6Subnet?: number | false
}

// `req.ip` is the socket address unless the app opts in with `trust proxy`, so
// `X-Forwarded-For` only counts when Express has been told whom to believe.
function clientAddress(req: Request): string {
	return req.ip ?? req.socket?.remoteAddress ?? 'unknown'
}

/**
 * Express middleware that applies a sliding-window rate limit.
 *
 * Keys on `req.ip`, with IPv6 cut to its `ipv6Subnet` prefix. Behind a reverse proxy that is the proxy's address, so set
 * `app.set('trust proxy', …)` to your proxy chain, or pass `keyGenerator`.
 * Responds `429` with the standard error envelope
 * `{ error: 'TooManyRequestsError', code: 'too_many_requests', message }` from
 * `@rtorcato/api-common/errors`, so clients parse it like any other error.
 */
export function rateLimitMiddleware({
	ipv6Subnet = 64,
	keyGenerator = (req) => ipKey(clientAddress(req), ipv6Subnet),
	...options
}: ExpressRateLimiterOptions): RequestHandler {
	assertIPv6Subnet(ipv6Subnet)
	const limiter = createRateLimiter(options)
	return (req, res, next) => {
		// Catch store and key rejections explicitly and forward — Express 4 doesn't
		// await async handlers, so a rejected promise would otherwise go unhandled.
		new Promise<string>((resolve) => resolve(keyGenerator(req)))
			.then((key) => limiter.check(key))
			.then((result) => {
				if (!result.allowed) {
					const err = new TooManyRequestsError()
					res.status(err.status).json(toErrorResponse(err))
					return
				}
				next()
			}, next)
	}
}
