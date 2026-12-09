import { expect, type Page, test } from '@playwright/test';

const FAKE_OLLAMA = 'http://127.0.0.1:4320';

const composer = (page: Page) => page.getByRole('textbox', { name: 'Message' });
const replies = (page: Page) =>
	page.locator('[data-chat-group-part="response"]');
const panel = (page: Page) => page.getByRole('dialog', { name: 'Settings' });
const marker = (page: Page) =>
	page.getByRole('button', { name: /Context compacted/ });
const fullNotice = (page: Page) =>
	page.getByText('This session has filled its context window');

async function send(page: Page, text: string) {
	await composer(page).fill(text);
	await composer(page).press('Enter');
	await expect(page.locator('.sm-chat-view-running')).toHaveCount(0, {
		timeout: 15_000
	});
}

/** Three exchanges, the last of which nearly fills the 8,192-token window. */
async function fillSession(page: Page, topic: string) {
	await page.goto('/');
	await send(page, `First about ${topic}`);
	await send(page, `Second about ${topic}`);
	await send(page, `Now fill the window about ${topic}`);
	await expect(replies(page)).toHaveCount(3);
	await expect(page.getByRole('meter', { name: 'Context used' })).toContainText(
		'98%'
	);
}

test('a full session stops and asks, and compacting lets it continue', async ({
	page,
	request
}) => {
	await fillSession(page, 'tea');

	await expect(fullNotice(page)).toBeVisible();

	// Opening and closing settings must not disturb the open session.
	await page.getByRole('button', { name: 'Settings' }).click();
	await expect(panel(page)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(panel(page)).toBeHidden();
	await expect(replies(page)).toHaveCount(3);
	await expect(fullNotice(page)).toBeVisible();

	await composer(page).fill('One more');
	await expect(
		page.getByRole('button', { name: 'Send message' })
	).toBeDisabled();
	await composer(page).press('Enter');
	await expect(replies(page)).toHaveCount(3);

	await page.getByRole('button', { name: 'Compact and continue' }).click();
	await expect(marker(page)).toBeVisible();
	await expect(marker(page)).toContainText(
		'2 messages above are now a summary'
	);
	await expect(fullNotice(page)).toBeHidden();
	// Nothing left the screen.
	await expect(
		page.getByText('First about tea', { exact: true })
	).toBeVisible();

	await marker(page).click();
	await expect(page.getByText('SUMMARY: they talked about tea.')).toBeVisible();

	await composer(page).press('Enter');
	await expect(page.locator('.sm-chat-view-running')).toHaveCount(0, {
		timeout: 15_000
	});
	await expect(replies(page)).toHaveCount(4);

	const sent = await (await request.get(`${FAKE_OLLAMA}/__last-chat`)).json();
	expect(sent.messages[0].role).toBe('system');
	expect(sent.messages[0].content).toContain('SUMMARY: they talked about tea.');
	const contents = sent.messages.map((m: { content: string }) => m.content);
	expect(contents).not.toContain('First about tea');
	expect(contents).toContain('Second about tea');
	expect(contents.at(-1)).toBe('One more');

	await page.reload();
	await expect(marker(page)).toBeVisible();
	await expect(replies(page)).toHaveCount(4);
});

test('the Context page shows the window and can switch to compacting automatically', async ({
	page
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Settings' }).click();
	await panel(page).getByRole('button', { name: 'Context' }).click();

	await expect(panel(page).getByText('8,192 tokens')).toHaveCount(2);
	const choice = panel(page).getByRole('radiogroup', { name: 'What happens' });
	await expect(
		choice.getByRole('radio', { name: 'Stop and ask' })
	).toBeChecked();
	await choice.getByRole('radio', { name: 'Compact' }).click();
	await expect(panel(page).getByText('Saved', { exact: true })).toBeVisible();
	await page.keyboard.press('Escape');

	await fillSession(page, 'bread');
	await expect(fullNotice(page)).toBeHidden();

	await send(page, 'Carry on');
	await expect(marker(page)).toBeVisible();
	await expect(replies(page)).toHaveCount(4);

	// Back to the default for anything that runs after this.
	await page.getByRole('button', { name: 'Settings' }).click();
	await panel(page).getByRole('button', { name: 'Context' }).click();
	await panel(page)
		.getByRole('radiogroup', { name: 'What happens' })
		.getByRole('radio', { name: 'Stop and ask' })
		.click();
	await expect(panel(page).getByText('Saved', { exact: true })).toBeVisible();
});
