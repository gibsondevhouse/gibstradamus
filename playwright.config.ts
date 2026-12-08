import { rmSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const APP_PORT = 4319;
const OLLAMA_PORT = 4320;
const DATA_DIR = '.e2e-data';

// Every run starts from an empty session database.
rmSync(DATA_DIR, { recursive: true, force: true });

export default defineConfig({
	testDir: 'e2e',
	testMatch: '*.e2e.ts',
	// The tests share one app and one database, so they run in order.
	workers: 1,
	fullyParallel: false,
	forbidOnly: Boolean(process.env.CI),
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? 'github' : 'list',
	use: {
		baseURL: `http://127.0.0.1:${APP_PORT}`,
		// The installed Chrome: no browser download.
		channel: 'chrome',
		viewport: { width: 1280, height: 800 },
		trace: 'retain-on-failure'
	},
	webServer: [
		{
			command: 'node e2e/fake-ollama.mjs',
			port: OLLAMA_PORT,
			env: { FAKE_OLLAMA_PORT: String(OLLAMA_PORT) },
			reuseExistingServer: false
		},
		{
			command: 'pnpm build && node build',
			port: APP_PORT,
			timeout: 120_000,
			reuseExistingServer: false,
			env: {
				HOST: '127.0.0.1',
				PORT: String(APP_PORT),
				OLLAMA_HOST: `http://127.0.0.1:${OLLAMA_PORT}`,
				OLLAMA_MODEL: 'fake-model',
				OLLAMA_NUM_CTX: '8192',
				GIBSTRADAMUS_DB: `${DATA_DIR}/test.db`
			}
		}
	]
});
