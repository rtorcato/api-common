import { TooManyRequestsError, toErrorResponse } from '../../errors/index.js'
import { createRateLimiter, type RateLimiterOptions } from '../index.js'
import type { Request, RequestHandler } from 'express'

export interface ExpressRateLimiterOptions extends RateLimiterOptions {
	/**
	 * Pick the key a request is counted under (user ID, API key, trusted proxy
	 * header, …). Defaults to `req.ip`, then the socket address. Only read
	 * headers here that a proxy you control sets; clients can send any value.
	 */
	keyGenerator?: (req: Request) => string | Promise<string>
}

// `req.ip` is the socket address unless the app opts in with `trust proxy`, so
// `X-Forwarded-For` only counts when Express has been told whom to believe.
function clientAddress(req: Request): string {
	return req.ip ?? req.socket?.remoteAddress ?? 'unknown'
}

/**
 * Express middleware that applies a sliding-window rate limit.
 *
 * Keys on `req.ip`. Behind a reverse proxy that is the proxy's address, so set
 * `app.set('trust proxy', …)` to your proxy chain, or pass `keyGenerator`.
 * Responds `429` with the standard error envelope
 * `{ error: 'TooManyRequestsError', code: 'too_many_requests', message }` from
 * `@rtorcato/api-common/errors`, so clients parse it like any other error.
 */
export function rateLimitMiddleware({
	keyGenerator = clientAddress,
	...options
}: ExpressRateLimiterOptions): RequestHandler {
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
