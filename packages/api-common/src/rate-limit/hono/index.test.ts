import { memoryStore } from '../index.js'
import { type Context, Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { type HonoRateLimiterOptions, rateLimitMiddleware } from './index.js'

// What `@hono/node-server` passes as `c.env`.
const from = (remoteAddress: string) => ({ incoming: { socket: { remoteAddress } } })

function buildApp(
	requests: number,
	windowMs: number,
	keyGenerator?: HonoRateLimiterOptions['keyGenerator']
) {
	const app = new Hono()
	app.use(rateLimitMiddleware({ requests, windowMs, store: memoryStore(), keyGenerator }))
	app.get('/', (c) => c.json({ ok: true }))
	return app
}

describe('rateLimitMiddleware', () => {
	it('allows requests within the limit', async () => {
		const app = buildApp(3, 60_000)
		const res = await app.request('/')
		expect(res.status).toBe(200)
	})

	it('blocks requests that exceed the limit', async () => {
		const app = buildApp(2, 60_000)
		await app.request('/')
		await app.request('/')
		const res = await app.request('/')
		expect(res.status).toBe(429)
		const body = await res.json()
		expect(body).toMatchObject({ error: 'TooManyRequestsError', code: 'too_many_requests' })
	})

	it('ignores forwarding headers', async () => {
		const app = buildApp(1, 60_000)
		const get = (header: string, value: string) =>
			app.request('/', { headers: { [header]: value } }, from('192.0.2.1'))
		await get('x-forwarded-for', '203.0.113.1')
		expect((await get('x-forwarded-for', '203.0.113.2')).status).toBe(429)
		expect((await get('x-real-ip', '203.0.113.3')).status).toBe(429)
	})

	it('keys on the connection address', async () => {
		const app = buildApp(1, 60_000)
		const get = (env: object) => app.request('/', {}, env)
		expect((await get(from('192.0.2.1'))).status).toBe(200)
		expect((await get(from('192.0.2.2'))).status).toBe(200)
		expect((await get({ server: from('192.0.2.1') })).status).toBe(429)
	})

	it('counts by keyGenerator, sync or async', async () => {
		for (const keyGenerator of [
			(c: Context) => c.req.header('x-api-key') ?? 'anonymous',
			async (c: Context) => c.req.header('x-api-key') ?? 'anonymous',
		]) {
			const app = buildApp(1, 60_000, keyGenerator)
			const get = (key: string) => app.request('/', { headers: { 'x-api-key': key } })
			expect((await get('a')).status).toBe(200)
			expect((await get('b')).status).toBe(200)
			expect((await get('a')).status).toBe(429)
		}
	})

	it('counts an IPv6 client by its /64, unless ipv6Subnet says otherwise', async () => {
		const statuses = async (ipv6Subnet?: number | false) => {
			const app = new Hono()
			app.use(
				rateLimitMiddleware({ requests: 1, windowMs: 60_000, store: memoryStore(), ipv6Subnet })
			)
			app.get('/', (c) => c.json({ ok: true }))
			const out: number[] = []
			for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2::2', '2001:db8:1:3::1']) {
				out.push((await app.request('/', {}, from(ip))).status)
			}
			return out
		}
		expect(await statuses()).toEqual([200, 429, 200])
		expect(await statuses(48)).toEqual([200, 429, 429])
		expect(await statuses(false)).toEqual([200, 200, 200])
	})

	it('rejects a bad ipv6Subnet when the middleware is built', () => {
		expect(() =>
			rateLimitMiddleware({ requests: 1, windowMs: 1, store: memoryStore(), ipv6Subnet: 0 })
		).toThrow(RangeError)
	})
})
