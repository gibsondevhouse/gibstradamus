/**
 * Format a timestamp following Skill Monger's transcript clock rules:
 * - Today: HH:MM
 * - Earlier this year: MM/DD HH:MM
 * - Prior years: YYYY-MM-DD HH:MM
 */
export function formatMessageTime(timestamp: number, now = Date.now()): string {
	const date = new Date(timestamp);
	const current = new Date(now);

	const hh = String(date.getHours()).padStart(2, '0');
	const mm = String(date.getMinutes()).padStart(2, '0');
	const timePart = `${hh}:${mm}`;

	const sameYear = date.getFullYear() === current.getFullYear();
	const sameDay =
		sameYear &&
		date.getMonth() === current.getMonth() &&
		date.getDate() === current.getDate();

	if (sameDay) {
		return timePart;
	}

	const month = String(date.getMonth() + 1).padStart(2, '0');
	const day = String(date.getDate()).padStart(2, '0');

	if (sameYear) {
		return `${month}/${day} ${timePart}`;
	}

	return `${date.getFullYear()}-${month}-${day} ${timePart}`;
}

const MONTHS = [
	'Jan',
	'Feb',
	'Mar',
	'Apr',
	'May',
	'Jun',
	'Jul',
	'Aug',
	'Sep',
	'Oct',
	'Nov',
	'Dec'
];

/** A session row's resting time: now, 5m, 3h, 2d, then Mar 4. */
export function formatRelativeShort(
	timestamp: number,
	now = Date.now()
): string {
	const seconds = Math.max(0, Math.round((now - timestamp) / 1000));
	if (seconds < 60) return 'now';
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}h`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days}d`;
	const date = new Date(timestamp);
	const label = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
	return date.getFullYear() === new Date(now).getFullYear()
		? label
		: `${label}, ${date.getFullYear()}`;
}

export type DateGroup = 'Today' | 'Yesterday' | 'Previous 7 days' | 'Older';

const GROUP_ORDER: DateGroup[] = [
	'Today',
	'Yesterday',
	'Previous 7 days',
	'Older'
];

function startOfDay(timestamp: number): number {
	const date = new Date(timestamp);
	date.setHours(0, 0, 0, 0);
	return date.getTime();
}

export function dateGroupOf(timestamp: number, now = Date.now()): DateGroup {
	const today = startOfDay(now);
	const dayMs = 24 * 60 * 60 * 1000;
	// Calendar days, so a session from 23:55 yesterday is Yesterday at 00:05.
	const daysAgo = Math.round((today - startOfDay(timestamp)) / dayMs);
	if (daysAgo <= 0) return 'Today';
	if (daysAgo === 1) return 'Yesterday';
	if (daysAgo < 7) return 'Previous 7 days';
	return 'Older';
}

/** Groups items (already newest first) under date headings, empty groups dropped. */
export function groupByDate<T extends { updatedAt: number }>(
	items: T[],
	now = Date.now()
): { label: DateGroup; items: T[] }[] {
	const buckets = new Map<DateGroup, T[]>();
	for (const item of items) {
		const label = dateGroupOf(item.updatedAt, now);
		const bucket = buckets.get(label);
		if (bucket) bucket.push(item);
		else buckets.set(label, [item]);
	}
	return GROUP_ORDER.filter((label) => buckets.has(label)).map((label) => ({
		label,
		items: buckets.get(label) ?? []
	}));
}
