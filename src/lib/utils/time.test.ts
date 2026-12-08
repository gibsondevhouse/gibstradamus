import { describe, expect, it } from 'vitest';
import {
	dateGroupOf,
	formatMessageTime,
	formatRelativeShort,
	groupByDate
} from './time';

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

describe('formatRelativeShort', () => {
	const now = new Date(2026, 11, 8, 12, 0, 0).getTime();
	const minute = 60_000;

	it('counts up through minutes, hours and days', () => {
		expect(formatRelativeShort(now - 20_000, now)).toBe('now');
		expect(formatRelativeShort(now - 5 * minute, now)).toBe('5m');
		expect(formatRelativeShort(now - 3 * 60 * minute, now)).toBe('3h');
		expect(formatRelativeShort(now - 2 * 24 * 60 * minute, now)).toBe('2d');
	});

	it('switches to a date after a week, with the year only when it differs', () => {
		expect(formatRelativeShort(new Date(2026, 2, 4).getTime(), now)).toBe(
			'Mar 4'
		);
		expect(formatRelativeShort(new Date(2025, 2, 4).getTime(), now)).toBe(
			'Mar 4, 2025'
		);
	});
});

describe('groupByDate', () => {
	const now = new Date(2026, 11, 8, 0, 5).getTime();

	it('uses calendar days, not 24-hour windows', () => {
		expect(dateGroupOf(new Date(2026, 11, 7, 23, 55).getTime(), now)).toBe(
			'Yesterday'
		);
		expect(dateGroupOf(new Date(2026, 11, 8, 0, 1).getTime(), now)).toBe(
			'Today'
		);
		expect(dateGroupOf(new Date(2026, 11, 3).getTime(), now)).toBe(
			'Previous 7 days'
		);
		expect(dateGroupOf(new Date(2026, 10, 1).getTime(), now)).toBe('Older');
	});

	it('keeps order within groups and drops empty groups', () => {
		const items = [
			{ id: 'a', updatedAt: new Date(2026, 11, 8, 0, 2).getTime() },
			{ id: 'b', updatedAt: new Date(2026, 10, 2).getTime() },
			{ id: 'c', updatedAt: new Date(2026, 10, 1).getTime() }
		];
		expect(groupByDate(items, now)).toEqual([
			{ label: 'Today', items: [items[0]] },
			{ label: 'Older', items: [items[1], items[2]] }
		]);
	});
});
