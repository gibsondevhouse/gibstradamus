import { expect, type Page, test } from '@playwright/test';

const composer = (page: Page) => page.getByRole('textbox', { name: 'Message' });
const replies = (page: Page) =>
	page.locator('[data-chat-group-part="response"]');
const working = (page: Page) => page.locator('.sm-chat-view-running');
const sessions = (page: Page) =>
	page.getByRole('navigation', { name: 'Sessions' });

async function send(page: Page, text: string) {
	await composer(page).fill(text);
	await composer(page).press('Enter');
}

/** Waits for a turn to start and finish. */
async function settled(page: Page) {
	await expect(working(page)).toHaveCount(0, { timeout: 15_000 });
}

test('a first message streams a reply, saves the session and survives a reload', async ({
	page
}) => {
	await page.goto('/');
	await expect(composer(page)).toBeFocused();
	await expect(page.getByRole('meter', { name: 'Context used' })).toHaveText(
		'0%'
	);

	await send(page, 'Hello there');
	await expect(page).toHaveURL(/\/s\/[0-9a-f-]{36}$/);
	await settled(page);

	await expect(replies(page)).toHaveCount(1);
	await expect(replies(page).first()).toContainText('Echo: Hello there');
	await expect(page.getByRole('button', { name: /^Thought/ })).toBeVisible();
	// 1,000 prompt tokens plus 24 written, of an 8,192 window.
	await expect(page.getByRole('meter', { name: 'Context used' })).toContainText(
		'13%'
	);
	// The model names the session after the first exchange.
	await expect(
		sessions(page).getByRole('link', { name: /About Hello there/ })
	).toBeVisible();
	await expect(
		page.getByRole('status').filter({ hasText: 'gibstradamus replied' })
	).toContainText('Echo: Hello there');

	await page.reload();
	await expect(replies(page).first()).toContainText('Echo: Hello there');
	await expect(page.getByRole('heading', { level: 1 })).toHaveText(
		'About Hello there'
	);
});

test('a follow-up in a reopened session stays on screen when its reply ends', async ({
	page
}) => {
	// Regression: the view used to fall back to the copy loaded when the
	// session was opened, hiding the new turn until a reload.
	await page.goto('/');
	await sessions(page)
		.getByRole('link', { name: /About Hello there/ })
		.click();
	await expect(replies(page)).toHaveCount(1);

	await send(page, 'And a second message');
	await settled(page);

	await expect(replies(page)).toHaveCount(2);
	await expect(replies(page).nth(1)).toContainText(
		'Echo: And a second message'
	);
	// It is still there a moment later, and after a reload.
	await page.waitForTimeout(500);
	await expect(replies(page)).toHaveCount(2);
	await page.reload();
	await expect(replies(page)).toHaveCount(2);
});

test('a failed reply offers Retry, which replaces it without adding a turn', async ({
	page
}) => {
	await page.goto('/');
	await send(page, 'Please fail once');
	await settled(page);

	const failure = page.getByRole('alert');
	await expect(failure).toContainText('The reply failed');
	await expect(replies(page)).toHaveCount(0);

	await failure.getByRole('button', { name: 'Retry' }).click();
	await settled(page);

	await expect(page.getByRole('alert')).toHaveCount(0);
	await expect(replies(page)).toHaveCount(1);
	await expect(replies(page).first()).toContainText('Echo: Please fail once');
	await expect(page.locator('[data-chat-flow-kind="user"]')).toHaveCount(1);

	await page.getByRole('button', { name: 'Regenerate reply' }).click();
	await settled(page);
	await expect(replies(page)).toHaveCount(1);
	await page.reload();
	await expect(replies(page)).toHaveCount(1);
	await expect(page.locator('[data-chat-flow-kind="user"]')).toHaveCount(1);
});

test('Stop ends a reply and marks it stopped', async ({ page }) => {
	await page.goto('/');
	await send(page, 'A slow answer please');
	await expect(working(page)).toBeVisible();
	await page.getByRole('button', { name: 'Stop generating' }).click();
	await settled(page);
	await expect(page.getByText('Stopped', { exact: true })).toBeVisible();
	await page.reload();
	await expect(page.getByText('Stopped', { exact: true })).toBeVisible();
});

test('search finds a session by message text, and delete asks first', async ({
	page
}) => {
	await page.goto('/');
	await page.getByRole('button', { name: 'Search sessions' }).click();
	await page
		.getByRole('combobox', { name: /Search sessions/ })
		.fill('second message');
	const result = page.getByRole('option').first();
	await expect(result).toContainText('About Hello there');
	await result.click();
	await expect(page).toHaveURL(/\/s\//);
	await expect(replies(page)).toHaveCount(2);

	const row = sessions(page)
		.getByRole('listitem')
		.filter({ hasText: 'About Hello there' })
		.first();
	await row.hover();
	await row.getByRole('button', { name: /Session actions/ }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();

	const dialog = page.getByRole('dialog', { name: 'Delete this session?' });
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(row).toBeVisible();

	await row.hover();
	await row.getByRole('button', { name: /Session actions/ }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await dialog.getByRole('button', { name: 'Delete session' }).click();
	await expect(page).toHaveURL(/\/$/);
	await expect(sessions(page).getByText('And a second message')).toHaveCount(0);
});

test('requests that are not from this machine are refused', async ({
	request
}) => {
	const foreignHost = await request.get('/api/sessions', {
		headers: { Host: 'attacker.example' }
	});
	expect(foreignHost.status()).toBe(403);

	const crossSite = await request.post('/api/chat', {
		headers: { Origin: 'https://attacker.example' },
		data: { message: 'hi' }
	});
	expect(crossSite.status()).toBe(403);
});
