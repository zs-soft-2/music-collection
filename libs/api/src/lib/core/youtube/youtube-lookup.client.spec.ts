import { firstValueFrom } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import { Functions, httpsCallable } from '@angular/fire/functions';

import { YoutubeLookupClient } from './youtube-lookup.client';

jest.mock('@angular/fire/functions', () => ({
	Functions: class {},
	httpsCallable: jest.fn(),
}));

describe('YoutubeLookupClient', () => {
	const callable = jest.fn();

	function setup() {
		callable.mockReset().mockResolvedValue({ data: { status: 'none' } });
		(httpsCallable as jest.Mock).mockReturnValue(callable);
		TestBed.configureTestingModule({
			providers: [{ provide: Functions, useValue: {} }],
		});

		return TestBed.inject(YoutubeLookupClient);
	}

	it('a youtubeLookup callable-t hívja a fajtával, és a választ adja vissza', async () => {
		const client = setup();

		await expect(
			firstValueFrom(client.match$({ artist: 'Opeth', name: 'Orchid' }))
		).resolves.toEqual({ status: 'none' });

		expect((httpsCallable as jest.Mock).mock.calls[0][1]).toBe(
			'youtubeLookup'
		);
		expect(callable).toHaveBeenCalledWith({
			kind: 'album-match',
			artist: 'Opeth',
			name: 'Orchid',
		});
	});

	it('az album-apply és a video-search is a saját fajtájával megy', async () => {
		const client = setup();

		await firstValueFrom(
			client.apply$({ albumUid: 'a1', playlistId: 'OLAK5uy_x', pairs: [] })
		);
		await firstValueFrom(
			client.searchVideos$({ target: 'artist', artist: 'Opeth' })
		);

		expect(callable).toHaveBeenNthCalledWith(
			1,
			expect.objectContaining({ kind: 'album-apply', albumUid: 'a1' })
		);
		expect(callable).toHaveBeenNthCalledWith(2, {
			kind: 'video-search',
			target: 'artist',
			artist: 'Opeth',
		});
	});

	it('a hibát változatlanul továbbadja', async () => {
		const client = setup();
		const quota = Object.assign(new Error('quota'), {
			code: 'functions/resource-exhausted',
		});

		callable.mockRejectedValue(quota);

		await expect(
			firstValueFrom(
				client.searchVideos$({ target: 'track', artist: 'Opeth' })
			)
		).rejects.toBe(quota);
	});
});
