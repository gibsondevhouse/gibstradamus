/**
 * Sends a change to the app's own API. Every such request carries a JSON
 * body, even an empty one: in a production build SvelteKit refuses a POST,
 * PUT, PATCH or DELETE that has no content type (a browser could send one
 * cross-site without a preflight), so a bodiless request works in dev and
 * returns 403 once built.
 */
export function sendJson(
	method: 'POST' | 'PATCH' | 'DELETE',
	url: string,
	body: unknown = {},
	signal?: AbortSignal
): Promise<Response> {
	return fetch(url, {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body),
		signal
	});
}
