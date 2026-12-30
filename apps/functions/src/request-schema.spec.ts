import { isValidValue, schemaOf } from './request-schema';

/**
 * #138: the artist's YouTube videos pass through an approved suggestion in
 * the same shape as the album's, so the catalog document (and the bundle,
 * which carries whole documents) gets the field as the form writes it.
 */
describe('request-schema, the artist youtubeVideoIds (AC-6)', () => {
	const rule = () => schemaOf('artist').fields['youtubeVideoIds'];

	it("is a field of the artist, like the album's", () => {
		expect(rule()).toEqual(schemaOf('album').fields['youtubeVideoIds']);
	});

	it('takes a list of short strings', () => {
		expect(isValidValue(rule(), ['dQw4w9WgXcQ', 'aaaaaaaaaaa'])).toBe(true);
		expect(isValidValue(rule(), [])).toBe(true);
	});

	it('refuses anything else', () => {
		expect(isValidValue(rule(), 'dQw4w9WgXcQ')).toBe(false);
		expect(isValidValue(rule(), [42])).toBe(false);
		expect(isValidValue(rule(), ['x'.repeat(41)])).toBe(false);
		expect(isValidValue(rule(), Array(51).fill('dQw4w9WgXcQ'))).toBe(false);
	});
});

describe('request-schema, the track youtubeMusicVideoId (#145, AC-2)', () => {
	const rule = () => schemaOf('track').fields['youtubeMusicVideoId'];

	it('is a field of the track, validated like the public video', () => {
		expect(rule()).toEqual(schemaOf('track').fields['youtubeVideoId']);
		expect(isValidValue(rule(), 'aaaaaaaaaaa')).toBe(true);
	});

	it('refuses a too long value and a non-string', () => {
		expect(isValidValue(rule(), 'x'.repeat(61))).toBe(false);
		expect(isValidValue(rule(), 42)).toBe(false);
	});
});
