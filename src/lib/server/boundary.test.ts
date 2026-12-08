import { describe, expect, it } from 'vitest';
import { checkBoundary, isLoopbackHost } from './boundary';

function req(method: string, host: string | null, origin?: string): Request {
	const headers = new Headers();
	if (host !== null) headers.set('host', host);
	if (origin) headers.set('origin', origin);
	// Request forbids setting Host directly in some runtimes; read it via a stub.
	return { method, headers } as unknown as Request;
}

describe('isLoopbackHost', () => {
	it('accepts loopback names with or without a port', () => {
		for (const host of [
			'localhost',
			'localhost:5173',
			'127.0.0.1:3000',
			'[::1]:5173',
			'LOCALHOST'
		]) {
			expect(isLoopbackHost(host)).toBe(true);
		}
	});

	it('rejects LAN addresses, rebinding names and missing hosts', () => {
		for (const host of [
			'192.168.1.20:3000',
			'gibdevlite.local',
			'attacker.example:3000',
			'localhost.attacker.example',
			''
		]) {
			expect(isLoopbackHost(host)).toBe(false);
		}
		expect(isLoopbackHost(null)).toBe(false);
	});
});

describe('checkBoundary', () => {
	it('allows a same-machine page and a local CLI', () => {
		expect(
			checkBoundary(req('POST', 'localhost:5173', 'http://localhost:5173'))
		).toEqual({ ok: true });
		expect(checkBoundary(req('POST', '127.0.0.1:3000'))).toEqual({ ok: true });
		expect(checkBoundary(req('GET', 'localhost:5173'))).toEqual({ ok: true });
	});

	it('blocks a request addressed to a non-loopback host (LAN or DNS rebinding)', () => {
		expect(checkBoundary(req('GET', '192.168.1.20:3000')).ok).toBe(false);
		expect(checkBoundary(req('POST', 'rebind.attacker.example')).ok).toBe(
			false
		);
	});

	it('blocks a cross-site POST even when the host is loopback', () => {
		expect(
			checkBoundary(req('POST', 'localhost:5173', 'https://attacker.example'))
				.ok
		).toBe(false);
		expect(checkBoundary(req('POST', 'localhost:5173', 'null')).ok).toBe(false);
	});
});
