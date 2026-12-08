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
