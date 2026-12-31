import {
	isYoutubeMusicItem,
	youtubeEmbedUrl,
	youtubeMusicLink,
} from './youtube-embed';

describe('youtube-embed', () => {
	const params = {
		origin: 'http://127.0.0.1:4200',
		autoplay: false,
		startIndex: 3,
	};
	const list = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';
	const videoId = 'dQw4w9WgXcQ';

	describe('youtubeEmbedUrl', () => {
		it('loads an album list from www.youtube.com at its position', () => {
			const url = new URL(
				youtubeEmbedUrl({ kind: 'playlist', id: list }, params) ?? ''
			);

			expect(url.origin).toBe('https://www.youtube.com');
			expect(url.pathname).toBe('/embed/videoseries');
			expect(url.searchParams.get('list')).toBe(list);
			expect(url.searchParams.get('index')).toBe('3');
			expect(url.searchParams.get('enablejsapi')).toBe('1');
			expect(url.searchParams.get('origin')).toBe(params.origin);
			expect(url.searchParams.has('autoplay')).toBe(false);
		});

		it('loads a YouTube Music track from www.youtube.com', () => {
			const url = new URL(
				youtubeEmbedUrl(
					{ kind: 'track', id: videoId },
					{ ...params, autoplay: true }
				) ?? ''
			);

			expect(url.origin).toBe('https://www.youtube.com');
			expect(url.pathname).toBe(`/embed/${videoId}`);
			expect(url.searchParams.get('autoplay')).toBe('1');
			expect(url.searchParams.has('list')).toBe(false);
		});

		it('keeps a public video on youtube-nocookie.com', () => {
			const url = new URL(
				youtubeEmbedUrl({ kind: 'video', id: videoId }, params) ?? ''
			);

			expect(url.origin).toBe('https://www.youtube-nocookie.com');
			expect(url.pathname).toBe(`/embed/${videoId}`);
		});

		it('builds no URL for an id that fails the check', () => {
			expect(
				youtubeEmbedUrl({ kind: 'video', id: 'x"><script>' }, params)
			).toBeNull();
			expect(
				youtubeEmbedUrl({ kind: 'playlist', id: 'bad list' }, params)
			).toBeNull();
		});
	});

	describe('youtubeMusicLink', () => {
		it('links an album list to its YouTube Music page', () => {
			expect(youtubeMusicLink({ kind: 'playlist', id: list })).toBe(
				`https://music.youtube.com/playlist?list=${list}`
			);
		});

		it('links a track to YouTube Music’s player', () => {
			expect(youtubeMusicLink({ kind: 'track', id: videoId })).toBe(
				`https://music.youtube.com/watch?v=${videoId}`
			);
		});

		it('gives no link for a public video or nothing', () => {
			expect(youtubeMusicLink({ kind: 'video', id: videoId })).toBeNull();
			expect(youtubeMusicLink(null)).toBeNull();
		});
	});

	it('counts lists and tracks as YouTube Music, not videos', () => {
		expect(isYoutubeMusicItem({ kind: 'playlist', id: list })).toBe(true);
		expect(isYoutubeMusicItem({ kind: 'track', id: videoId })).toBe(true);
		expect(isYoutubeMusicItem({ kind: 'video', id: videoId })).toBe(false);
		expect(isYoutubeMusicItem(null)).toBe(false);
	});
});
