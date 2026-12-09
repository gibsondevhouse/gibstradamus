// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** The settings panel's open tab; absent when the panel is closed. */
			settings?: 'character' | 'about' | 'context';
		}
		// interface Platform {}
	}
}

export {};
