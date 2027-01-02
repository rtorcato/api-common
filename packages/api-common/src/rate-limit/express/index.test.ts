import { memoryStore } from '../index.js'
import express from 'express'
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { type ExpressRateLimiterOptions, rateLimitMiddleware } from './index.js'

function buildApp(
	requests: number,
	windowMs: number,
	keyGenerator?: ExpressRateLimiterOptions['keyGenerator'],
	trustProxy?: number
) {
	const app = express()
	if (trustProxy !== undefined) app.set('trust proxy', trustProxy)
	app.use(rateLimitMiddleware({ requests, windowMs, store: memoryStore(), keyGenerator }))
	app.get('/', (_req, res) => res.json({ ok: true }))
	return app
}

describe('rateLimitMiddleware', () => {
	it('allows requests within the limit', async () => {
		const app = buildApp(3, 60_000)
		const res = await request(app).get('/')
		expect(res.status).toBe(200)
	})

	it('blocks requests that exceed the limit', async () => {
		const app = buildApp(2, 60_000)
		await request(app).get('/')
		await request(app).get('/')
		const res = await request(app).get('/')
		expect(res.status).toBe(429)
		expect(res.body).toMatchObject({ error: 'TooManyRequestsError', code: 'too_many_requests' })
	})

	it('ignores X-Forwarded-For unless the proxy is trusted', async () => {
		const app = buildApp(1, 60_000)
		await request(app).get('/').set('X-Forwarded-For', '203.0.113.1')
		const res = await request(app).get('/').set('X-Forwarded-For', '203.0.113.2')
		expect(res.status).toBe(429)
	})

	it('keys on the address the trusted proxy appended', async () => {
		const app = buildApp(1, 60_000, undefined, 1)
		const get = (xff: string) => request(app).get('/').set('X-Forwarded-For', xff)
		expect((await get('198.51.100.1, 203.0.113.1')).status).toBe(200)
		expect((await get('198.51.100.2, 203.0.113.1')).status).toBe(429)
		expect((await get('203.0.113.2')).status).toBe(200)
	})

	it('counts by keyGenerator, sync or async', async () => {
		for (const keyGenerator of [
			(req: express.Request) => req.get('x-api-key') ?? 'anonymous',
			async (req: express.Request) => req.get('x-api-key') ?? 'anonymous',
		]) {
			const app = buildApp(1, 60_000, keyGenerator)
			const get = (key: string) => request(app).get('/').set('X-API-Key', key)
			expect((await get('a')).status).toBe(200)
			expect((await get('b')).status).toBe(200)
			expect((await get('a')).status).toBe(429)
		}
	})

	it('forwards a keyGenerator error to the error handler', async () => {
		const app = buildApp(1, 60_000, () => {
			throw new Error('no key')
		})
		const res = await request(app).get('/')
		expect(res.status).toBe(500)
	})

	it('counts an IPv6 client by its /64, unless ipv6Subnet says otherwise', async () => {
		const statuses = async (ipv6Subnet?: number | false) => {
			const app = express()
			app.set('trust proxy', 1)
			app.use(
				rateLimitMiddleware({ requests: 1, windowMs: 60_000, store: memoryStore(), ipv6Subnet })
			)
			app.get('/', (_req, res) => res.json({ ok: true }))
			const get = (ip: string) => request(app).get('/').set('X-Forwarded-For', ip)
			const out: number[] = []
			for (const ip of ['2001:db8:1:2::1', '2001:db8:1:2::2', '2001:db8:1:3::1']) {
				out.push((await get(ip)).status)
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
