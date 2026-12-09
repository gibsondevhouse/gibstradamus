// A stand-in for Ollama so browser tests get the same replies every run.
// It answers the three calls the app makes: list models, stream a chat, and
// a one-shot chat for the session title.
import { createServer } from 'node:http';

const PORT = Number(process.env.FAKE_OLLAMA_PORT ?? 4320);
const MODEL = 'fake-model';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Prompts containing "fail once" fail the first time they are answered. */
const failed = new Set();

/** The most recent streaming chat request. */
let lastChat = null;

function readBody(request) {
	return new Promise((resolve) => {
		let text = '';
		request.on('data', (chunk) => {
			text += chunk;
		});
		request.on('end', () => resolve(text ? JSON.parse(text) : {}));
	});
}

const server = createServer(async (request, response) => {
	if (request.url === '/api/tags') {
		response.writeHead(200, { 'Content-Type': 'application/json' });
		response.end(JSON.stringify({ models: [{ name: MODEL }] }));
		return;
	}

	// What Ollama reports as loaded: the model, at the window the tests ask for.
	if (request.url === '/api/ps') {
		response.writeHead(200, { 'Content-Type': 'application/json' });
		response.end(
			JSON.stringify({ models: [{ name: MODEL, context_length: 8192 }] })
		);
		return;
	}

	// Lets a test see exactly what the app last sent to the model.
	if (request.url === '/__last-chat') {
		response.writeHead(200, { 'Content-Type': 'application/json' });
		response.end(JSON.stringify(lastChat));
		return;
	}

	if (request.url === '/api/chat' && request.method === 'POST') {
		const body = await readBody(request);
		if (body.stream !== false) lastChat = body;
		const prompt = body.messages.at(-1)?.content ?? '';

		if (
			body.stream === false &&
			/compacting a conversation/.test(body.messages[0]?.content ?? '')
		) {
			response.writeHead(200, { 'Content-Type': 'application/json' });
			response.end(
				JSON.stringify({
					model: MODEL,
					message: {
						role: 'assistant',
						content: 'SUMMARY: they talked about tea.'
					},
					done: true
				})
			);
			return;
		}

		if (body.stream === false) {
			response.writeHead(200, { 'Content-Type': 'application/json' });
			// The title prompt quotes the first message; name the session after it.
			const first = /First message:\n(.*)/.exec(prompt)?.[1] ?? 'session';
			const title = `About ${first.split(/\s+/).slice(0, 3).join(' ')}`;
			response.end(
				JSON.stringify({
					model: MODEL,
					message: { role: 'assistant', content: title },
					done: true
				})
			);
			return;
		}

		if (/fail once/i.test(prompt) && !failed.has(prompt)) {
			failed.add(prompt);
			response.writeHead(500, { 'Content-Type': 'application/json' });
			response.end(JSON.stringify({ error: 'fake runner crashed' }));
			return;
		}

		response.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
		const line = (chunk) =>
			response.write(`${JSON.stringify({ model: MODEL, ...chunk })}\n`);
		line({
			message: { role: 'assistant', content: '', thinking: 'Working it out.' },
			done: false
		});
		await sleep(/slow/i.test(prompt) ? 1500 : 40);
		for (const word of `Echo: ${prompt}`.split(/(?<= )/)) {
			line({ message: { role: 'assistant', content: word }, done: false });
			await sleep(15);
		}
		line({
			message: { role: 'assistant', content: '' },
			done: true,
			// "fill the window" reports a prompt that nearly fills the 8,192 the
			// tests run with.
			prompt_eval_count: /fill the window/i.test(prompt)
				? 8000
				: 1000 * body.messages.length,
			eval_count: 24,
			total_duration: 5_000_000
		});
		response.end();
		return;
	}

	response.writeHead(404);
	response.end();
});

server.listen(PORT, '127.0.0.1', () => {
	console.log(`fake Ollama on http://127.0.0.1:${PORT}`);
});
