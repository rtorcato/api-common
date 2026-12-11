import type { HealthRegistry } from '../index.js'

/**
 * Liveness probe handler for Fetch API runtimes (TanStack Start, Next.js route
 * handlers, Cloudflare Workers, Bun, srvx) — always `200 { status: 'healthy' }`.
 * Mount at `/healthz`. Answering at all proves the event loop is responsive; it
 * runs no dependency checks by design.
 */
export function livenessHandler(): (req: Request) => Response {
	return () => Response.json({ status: 'healthy' }, { status: 200 })
}

/**
 * Readiness probe handler for Fetch API runtimes — runs the registry's checks
 * and responds `200` when all pass or `503` when any fail, with the full report
 * as the body. Mount at `/readyz`.
 */
export function readinessHandler(registry: HealthRegistry): (req: Request) => Promise<Response> {
	return async () => {
		const report = await registry.run()
		return Response.json(report, { status: report.status === 'healthy' ? 200 : 503 })
	}
}
