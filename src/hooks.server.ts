import type { Handle } from '@sveltejs/kit/hooks';
import { checkBoundary, SECURITY_HEADERS } from '#lib/server/boundary';

export const handle: Handle = async ({ event, resolve }) => {
	const verdict = checkBoundary(event.request);
	if (!verdict.ok) {
		console.warn(
			JSON.stringify({
				event: 'boundary_rejected',
				method: event.request.method,
				path: event.url.pathname,
				reason: verdict.reason
			})
		);
		return new Response('Forbidden', {
			status: 403,
			headers: {
				'Content-Type': 'text/plain; charset=utf-8',
				...SECURITY_HEADERS
			}
		});
	}

	const response = await resolve(event);
	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		response.headers.set(name, value);
	}
	return response;
};
