import { YOUTUBE_MUSIC_SETTING } from './youtube-music.setting';

describe('YOUTUBE_MUSIC_SETTING', () => {
	it('reads a missing document as no subscription', () => {
		expect(YOUTUBE_MUSIC_SETTING.toValue({})).toBe(false);
	});

	it('reads a stored subscription', () => {
		expect(YOUTUBE_MUSIC_SETTING.toValue({ subscribed: true })).toBe(true);
	});

	it('takes nothing but true for a subscription', () => {
		expect(YOUTUBE_MUSIC_SETTING.toValue({ subscribed: 'yes' })).toBe(
			false
		);
		expect(YOUTUBE_MUSIC_SETTING.toValue({ subscribed: 1 })).toBe(false);
	});

	it('writes the subscribed flag', () => {
		expect(YOUTUBE_MUSIC_SETTING.toDocument(true)).toEqual({
			subscribed: true,
		});
		expect(
			YOUTUBE_MUSIC_SETTING.toValue(
				YOUTUBE_MUSIC_SETTING.toDocument(false)
			)
		).toBe(false);
	});
});
