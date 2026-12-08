import { describe, expect, it } from 'vitest';
import { formatMessageTime } from './time';

describe('formatMessageTime', () => {
	it('formats same-day timestamps as HH:MM', () => {
		const now = new Date(2026, 11, 8, 14, 30).getTime();
		const earlierToday = new Date(2026, 11, 8, 9, 5).getTime();
		expect(formatMessageTime(earlierToday, now)).toBe('09:05');
	});

	it('formats earlier same-year timestamps as MM/DD HH:MM', () => {
		const now = new Date(2026, 11, 8, 14, 30).getTime();
		const earlierThisYear = new Date(2026, 10, 28, 9, 15).getTime();
		expect(formatMessageTime(earlierThisYear, now)).toBe('11/28 09:15');
	});

	it('formats prior-year timestamps as YYYY-MM-DD HH:MM', () => {
		const now = new Date(2026, 11, 8, 14, 30).getTime();
		const lastYear = new Date(2025, 11, 30, 18, 40).getTime();
		expect(formatMessageTime(lastYear, now)).toBe('2025-12-30 18:40');
	});
});
