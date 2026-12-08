import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendJson } from './api';

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('sendJson', () => {
	it('always sends a JSON content type and body, even with nothing to say', async () => {
		const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));
		vi.stubGlobal('fetch', fetchMock);

		await sendJson('DELETE', '/api/sessions/abc');
		await sendJson('PATCH', '/api/sessions/abc', { title: 'New' });

		expect(fetchMock).toHaveBeenNthCalledWith(
			1,
			'/api/sessions/abc',
			expect.objectContaining({
				method: 'DELETE',
				headers: { 'Content-Type': 'application/json' },
				body: '{}'
			})
		);
		expect(fetchMock).toHaveBeenNthCalledWith(
			2,
			'/api/sessions/abc',
			expect.objectContaining({ method: 'PATCH', body: '{"title":"New"}' })
		);
	});
});
