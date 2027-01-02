import { describe, expect, it } from 'vitest'
import { ipKey } from './index.js'

describe('ipKey', () => {
	it('gives every address in a /64 the same key', () => {
		const key = '2001:db8:1:2:0:0:0:0/64'
		expect(ipKey('2001:db8:1:2:3:4:5:6')).toBe(key)
		expect(ipKey('2001:db8:1:2:ffff:ffff:ffff:ffff')).toBe(key)
		expect(ipKey('2001:0DB8:0001:0002::1')).toBe(key)
		expect(ipKey('2001:db8:1:3::1')).not.toBe(key)
	})

	it('cuts at the chosen prefix, including inside a group', () => {
		expect(ipKey('2001:db8:1:2ff::1', 56)).toBe('2001:db8:1:200:0:0:0:0/56')
		expect(ipKey('2001:db8:1:2ff::1', 48)).toBe('2001:db8:1:0:0:0:0:0/48')
		expect(ipKey('2001:db8::1', 128)).toBe('2001:db8:0:0:0:0:0:1/128')
		expect(ipKey('2001:db8::1', false)).toBe('2001:db8::1')
	})

	it('drops the zone from a link-local address', () => {
		expect(ipKey('fe80::1%en0')).toBe('fe80:0:0:0:0:0:0:0/64')
	})

	it.each([
		'203.0.113.7',
		'::ffff:203.0.113.7',
		'::ffff:cb00:7107',
		'64:ff9b::203.0.113.7',
		'unknown',
		'',
		'203.0.113.7:443',
		'[2001:db8::1]:443',
		'2001:db8:::1',
		'not:an:address',
	])('leaves %j unchanged', (address) => {
		expect(ipKey(address)).toBe(address)
	})

	it.each([0, 129, 64.5, Number.NaN])('rejects a prefix of %s', (ipv6Subnet) => {
		expect(() => ipKey('2001:db8::1', ipv6Subnet)).toThrow(RangeError)
	})
})
