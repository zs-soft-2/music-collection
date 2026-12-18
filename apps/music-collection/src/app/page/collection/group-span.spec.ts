import { countColumns, groupSpan } from './group-span';

describe('groupSpan', () => {
	it('gives a group as many columns as it has records', () => {
		expect(groupSpan(1, 6)).toBe('span 1');
		expect(groupSpan(2, 6)).toBe('span 2');
		expect(groupSpan(5, 6)).toBe('span 5');
	});

	it('gives a group that fills the row the whole row', () => {
		expect(groupSpan(6, 6)).toBe('1 / -1');
	});

	it('gives a group wider than the row the whole row', () => {
		expect(groupSpan(20, 6)).toBe('1 / -1');
	});

	it('keeps every group a row until the grid has been measured', () => {
		expect(groupSpan(1, 0)).toBe('1 / -1');
		expect(groupSpan(3, Number.NaN)).toBe('1 / -1');
	});

	it('keeps every group a row on a grid one column wide', () => {
		expect(groupSpan(1, 1)).toBe('1 / -1');
		expect(groupSpan(4, 1)).toBe('1 / -1');
	});

	it('never asks for less than a column', () => {
		expect(groupSpan(0, 6)).toBe('span 1');
		expect(groupSpan(Number.NaN, 6)).toBe('span 1');
	});
});

describe('countColumns', () => {
	it('counts the tracks the browser laid out', () => {
		expect(countColumns('212px 212px 212px')).toBe(3);
		expect(countColumns('  150.5px   150.5px ')).toBe(2);
	});

	it('finds no columns on an element that is not a grid', () => {
		expect(countColumns('none')).toBe(0);
		expect(countColumns('')).toBe(0);
		expect(countColumns(null)).toBe(0);
		expect(countColumns(undefined)).toBe(0);
	});

	it('does not count the line names between the tracks', () => {
		expect(countColumns('[full-start] 200px 200px [full-end]')).toBe(2);
	});
});
