import { expect, type Page, test } from '@playwright/test';

const FAKE_OLLAMA = 'http://127.0.0.1:4320';

const panel = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const composer = (page: Page) => page.getByRole('textbox', { name: 'Message' });

async function openSettings(page: Page) {
	await page.getByRole('button', { name: 'Settings' }).click();
	await expect(panel(page)).toBeVisible();
}

test('the character can be renamed and given a greeting, and both persist', async ({
	page
}) => {
	await page.goto('/');
	await openSettings(page);

	await panel(page).getByLabel('Name').fill('Ada');
	await panel(page).getByLabel('Greeting').fill('What are we building today?');
	await panel(page).getByLabel('Greeting').blur();
	await expect(panel(page).getByRole('status')).toHaveText('Saved');

	await page.keyboard.press('Escape');
	await expect(panel(page)).toBeHidden();
	await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();

	const hero = page.locator('.sm-conversation-hero-shell');
	await expect(hero).toContainText('Ada');
	await expect(hero).toContainText('What are we building today?');

	await page.reload();
	await expect(page.locator('.sm-conversation-hero-shell')).toContainText(
		'Ada'
	);
});

test('a dial changes what the model is told, and the model is told it', async ({
	page,
	request
}) => {
	await page.goto('/');
	await openSettings(page);

	const length = panel(page).getByRole('radiogroup', { name: 'Answer length' });
	await length.getByRole('radio', { name: 'Brief' }).click();
	await expect(length.getByRole('radio', { name: 'Brief' })).toBeChecked();
	await expect(panel(page).getByRole('status')).toHaveText('Saved');

	await panel(page)
		.getByRole('button', { name: /tokens at the start/ })
		.click();
	await expect(panel(page).locator('#told-body')).toContainText(
		'Your name is Ada.'
	);
	await expect(panel(page).locator('#told-body')).toContainText(
		'Keep answers brief.'
	);

	// Back closes the panel, like any other step in history.
	await page.goBack();
	await expect(panel(page)).toBeHidden();

	await composer(page).fill('Hello Ada');
	await composer(page).press('Enter');
	await expect(page.locator('.sm-chat-view-running')).toHaveCount(0, {
		timeout: 15_000
	});

	const sent = await (await request.get(`${FAKE_OLLAMA}/__last-chat`)).json();
	expect(sent.messages[0]).toEqual({
		role: 'system',
		content: 'Your name is Ada.\n\nKeep answers brief.'
	});
	expect(sent.messages.at(-1)).toEqual({ role: 'user', content: 'Hello Ada' });
});

test('notes about you are saved and counted', async ({ page }) => {
	await page.goto('/');
	await openSettings(page);
	await panel(page).getByRole('button', { name: 'About you' }).click();

	const notes = panel(page).getByLabel('Notes');
	await notes.fill('I write Rust and prefer short examples.');
	await notes.blur();
	await expect(panel(page).getByRole('status')).toHaveText('Saved');
	await expect(panel(page)).toContainText('about 10 tokens');

	await page.reload();
	await openSettings(page);
	await panel(page).getByRole('button', { name: 'About you' }).click();
	await expect(panel(page).getByLabel('Notes')).toHaveValue(
		'I write Rust and prefer short examples.'
	);
});

test('a refused setting keeps its text and says why', async ({ page }) => {
	await page.goto('/');
	await openSettings(page);
	const name = panel(page).getByLabel('Name');
	await name.fill('   ');
	await name.blur();
	await expect(panel(page).getByRole('alert')).toHaveText(
		'The name cannot be empty.'
	);
	// Put it back for anything that runs after this.
	await name.fill('gibstradamus');
	await name.blur();
	await expect(panel(page).getByRole('status')).toHaveText('Saved');
});
