import { describe, expect, it } from 'vitest'
import { createHealthRegistry } from '../index.js'
import { livenessHandler, readinessHandler } from './index.js'

const request = (path: string) => new Request(`http://localhost${path}`)

describe('health fetch handlers', () => {
	it('liveness always returns 200 with a JSON body', async () => {
		const res = livenessHandler()(request('/healthz'))
		expect(res.status).toBe(200)
		expect(res.headers.get('content-type')).toContain('application/json')
		expect(await res.json()).toEqual({ status: 'healthy' })
	})

	it('readiness returns 200 when checks pass', async () => {
		const reg = createHealthRegistry()
		reg.register('db', () => {})
		const res = await readinessHandler(reg)(request('/readyz'))
		expect(res.status).toBe(200)
		expect(await res.json()).toEqual({
			status: 'healthy',
			checks: { db: { status: 'healthy' } },
		})
	})

	it('readiness returns 200 with no checks registered', async () => {
		const res = await readinessHandler(createHealthRegistry())(request('/readyz'))
		expect(res.status).toBe(200)
		expect(await res.json()).toEqual({ status: 'healthy', checks: {} })
	})

	it('readiness returns 503 when a check fails', async () => {
		const reg = createHealthRegistry()
		reg.register('db', () => {
			throw new Error('down')
		})
		const res = await readinessHandler(reg)(request('/readyz'))
		expect(res.status).toBe(503)
		expect(res.headers.get('content-type')).toContain('application/json')
		expect(await res.json()).toEqual({
			status: 'unhealthy',
			checks: { db: { status: 'unhealthy', error: 'down' } },
		})
	})

	it('readiness returns 503 when an async check rejects', async () => {
		const reg = createHealthRegistry()
		reg.register('ok', async () => {})
		reg.register('broker', async () => {
			throw new Error('disconnected')
		})
		const res = await readinessHandler(reg)(request('/readyz'))
		expect(res.status).toBe(503)
		expect(((await res.json()) as { status: string }).status).toBe('unhealthy')
	})
})
