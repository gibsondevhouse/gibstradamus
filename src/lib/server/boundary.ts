/**
 * The local-only trust boundary. gibstradamus has no accounts, so the only
 * thing standing between the Ollama GPU and the network is this check: the
 * request must name a loopback host, and any state-changing request must come
 * from a loopback origin. That blocks LAN access if the server is bound
 * broadly, and DNS rebinding from a hostile page in the browser.
 */

const LOOPBACK_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function hostnameOf(hostHeader: string): string {
	// IPv6 hosts arrive bracketed with an optional port: [::1]:5173.
	if (hostHeader.startsWith('[')) {
		const end = hostHeader.indexOf(']');
		return end === -1 ? hostHeader : hostHeader.slice(0, end + 1);
	}
	return hostHeader.split(':')[0] ?? '';
}

export function isLoopbackHost(hostHeader: string | null): boolean {
	if (!hostHeader) return false;
	return LOOPBACK_HOSTNAMES.has(hostnameOf(hostHeader.trim().toLowerCase()));
}

export function isLoopbackOrigin(origin: string): boolean {
	try {
		const { hostname } = new URL(origin);
		return LOOPBACK_HOSTNAMES.has(hostname.toLowerCase());
	} catch {
		return false;
	}
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export type BoundaryVerdict = { ok: true } | { ok: false; reason: string };

export function checkBoundary(request: Request): BoundaryVerdict {
	if (!isLoopbackHost(request.headers.get('host'))) {
		return { ok: false, reason: 'Host is not a loopback address.' };
	}
	if (!SAFE_METHODS.has(request.method)) {
		const origin = request.headers.get('origin');
		// Browsers always send Origin on cross-site POSTs; a missing one means a
		// non-browser local client such as curl, which already runs as the owner.
		if (origin !== null && !isLoopbackOrigin(origin)) {
			return { ok: false, reason: 'Origin is not a loopback address.' };
		}
	}
	return { ok: true };
}

/** Baseline headers from the gdh web-security baseline; CSP comes from kit.csp. */
export const SECURITY_HEADERS: Record<string, string> = {
	'X-Content-Type-Options': 'nosniff',
	'X-Frame-Options': 'DENY',
	'Referrer-Policy': 'no-referrer',
	'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
	'Cross-Origin-Opener-Policy': 'same-origin'
};
