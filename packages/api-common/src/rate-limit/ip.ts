// Pure string work, no `node:net`: the Hono adapter also runs outside Node.

// The eight 16-bit groups of an IPv6 address, or `undefined` for anything else.
function parseIPv6(address: string): number[] | undefined {
	const host = address.split('%')[0] ?? ''
	if (!host.includes(':') || !/^[\da-f:.]+$/i.test(host)) return undefined
	let canonical: string
	try {
		// The URL parser validates, and rewrites every spelling to hex groups.
		canonical = new URL(`http://[${host}]`).hostname.slice(1, -1)
	} catch {
		return undefined
	}
	const [head = '', tail] = canonical.split('::')
	const left = head ? head.split(':') : []
	const right = tail ? tail.split(':') : []
	const zeros = Array<string>(8 - left.length - right.length).fill('0')
	return [...left, ...zeros, ...right].map((group) => Number.parseInt(group, 16))
}

// IPv4-mapped (`::ffff:0:0/96`, a dual-stack socket) and NAT64 (`64:ff9b::/96`)
// addresses are one IPv4 client each; a prefix would put them all together.
function carriesIPv4(groups: number[]): boolean {
	const prefix = groups.slice(0, 6).join(':')
	return prefix === '0:0:0:0:0:65535' || prefix === '100:65435:0:0:0:0'
}

export function assertIPv6Subnet(ipv6Subnet: number | false): void {
	if (ipv6Subnet === false) return
	if (!Number.isInteger(ipv6Subnet) || ipv6Subnet < 1 || ipv6Subnet > 128) {
		throw new RangeError(`ipv6Subnet must be false or an integer from 1 to 128: ${ipv6Subnet}`)
	}
}

/**
 * Turn a client address into a rate-limit key.
 *
 * One IPv6 client usually holds a whole subnet and can move between its
 * addresses, so an IPv6 address is cut to its first `ipv6Subnet` bits (`false`
 * keeps all of it). IPv4, including IPv4 written as IPv6, and anything that is
 * not an IPv6 address are returned unchanged.
 *
 * ```ts
 * ipKey('2001:db8:1:2:3:4:5:6') // '2001:db8:1:2:0:0:0:0/64'
 * ipKey('203.0.113.7') // '203.0.113.7'
 * ```
 */
export function ipKey(address: string, ipv6Subnet: number | false = 64): string {
	assertIPv6Subnet(ipv6Subnet)
	if (ipv6Subnet === false) return address
	const groups = parseIPv6(address)
	if (!groups || carriesIPv4(groups)) return address
	const masked = groups.map((group, i) => {
		const bits = Math.min(Math.max(ipv6Subnet - i * 16, 0), 16)
		return (group & (0xffff << (16 - bits))).toString(16)
	})
	return `${masked.join(':')}/${ipv6Subnet}`
}
