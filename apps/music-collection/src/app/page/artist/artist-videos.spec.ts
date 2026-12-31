import { bandVideoIds } from './artist-videos';

const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';
const C = 'ccccccccccc';
const D = 'ddddddddddd';
const E = 'eeeeeeeeeee';

describe('bandVideoIds (REQ-YT-013)', () => {
	it('az előadó videói, aztán diszkográfia-sorrendben az album és a számai videói', () => {
		expect(
			bandVideoIds(
				[A],
				['first', 'second'],
				{ first: [B], second: [D] },
				{ first: [C], second: [E] }
			)
		).toEqual([A, B, C, D, E]);
	});

	it('egy videót egyszer mutat, az első helyén', () => {
		expect(
			bandVideoIds(
				[A],
				['first', 'second'],
				{ first: [B, A] },
				{ second: [B, C] }
			)
		).toEqual([A, B, C]);
	});

	it('a diszkográfián kívüli album videóit nem veszi fel, az érvénytelen azonosítót kihagyja', () => {
		expect(
			bandVideoIds(['short'], ['first'], { other: [A], first: [B] }, {})
		).toEqual([B]);
	});

	it('videó nélkül üres', () => {
		expect(bandVideoIds([], ['first'], {}, {})).toEqual([]);
	});
});
