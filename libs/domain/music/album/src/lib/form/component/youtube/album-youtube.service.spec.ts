import { Subject, of, throwError } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import {
	AlbumStateService,
	AuthorizationService,
	YoutubeAlbumMatchResponse,
	YoutubeAlbumSuggestion,
	YoutubeSongPair,
	YoutubeVideoResult,
} from '@music-collection/api';

import { AlbumFormService } from '../album-form.service';
import { AlbumYoutubeService } from './album-youtube.service';

const PLAYLIST = 'OLAK5uy_kOrchidOrchidOrchidOrchidOrch';
const LINK = `https://music.youtube.com/playlist?list=${PLAYLIST}`;

const candidate = (playlistId: string): YoutubeAlbumSuggestion => ({
	source: { kind: 'playlist', playlistId },
	playlistId,
	title: 'Album - Orchid',
	channel: 'Opeth - Topic',
	thumbnailUrl: null,
	itemCount: 7,
	url: `https://music.youtube.com/playlist?list=${playlistId}`,
	score: 0.8,
});

const song = (
	trackUid: string,
	overrides: Partial<YoutubeSongPair> = {}
): YoutubeSongPair => ({
	trackUid,
	index: 1,
	name: trackUid,
	existingId: null,
	video: { id: `${trackUid}`.padEnd(11, 'x'), title: trackUid },
	selectable: true,
	...overrides,
});

const video = (id: string): YoutubeVideoResult => ({
	id,
	title: id,
	channel: 'Opeth',
	thumbnailUrl: null,
	durationSec: 200,
	year: 2001,
});

const answer = (
	overrides: Partial<YoutubeAlbumMatchResponse>
): YoutubeAlbumMatchResponse => ({
	status: 'none',
	source: null,
	playlistId: null,
	candidates: [],
	songs: null,
	...overrides,
});

interface Setup {
	saved?: string | null;
	youtubeMusic?: string;
	youtubeVideos?: string | null;
	admin?: boolean;
	permitted?: boolean;
}

function setup(options: Setup = {}) {
	const formGroup = new FormGroup({
		artist: new FormControl({ name: 'Opeth', uid: 'artist-1' }),
		name: new FormControl('Orchid'),
		year: new FormControl<number | null>(1995),
		youtubeMusic: new FormControl(options.youtubeMusic ?? ''),
		youtubeVideos: new FormControl<string | null>(
			options.youtubeVideos ?? null
		),
	});
	const form = {
		currentFormGroup: jest.fn(() => formGroup),
		savedAlbumUid: jest.fn(() =>
			options.saved === undefined ? 'album-1' : options.saved
		),
		markFormChanged: jest.fn(),
	};
	const state = {
		matchYoutube$: jest.fn(() => of(answer({}))),
		applyYoutubeTrackIds$: jest.fn(() => of({ written: 0, skipped: 0 })),
		searchYoutubeVideos$: jest.fn(() =>
			of({ videos: [] as YoutubeVideoResult[] })
		),
		dispatchAddEntityAction: jest.fn(),
		dispatchUpdateEntityAction: jest.fn(),
	};
	const authorization = {
		hasRole: jest.fn(() => options.admin ?? false),
		hasPermission: jest.fn(() => options.permitted ?? true),
	};

	TestBed.configureTestingModule({
		providers: [
			AlbumYoutubeService,
			{ provide: AlbumFormService, useValue: form },
			{ provide: AlbumStateService, useValue: state },
			{ provide: AuthorizationService, useValue: authorization },
		],
	});
	jest.spyOn(console, 'error').mockImplementation(() => undefined);

	return {
		service: TestBed.inject(AlbumYoutubeService),
		formGroup,
		form,
		state,
		authorization,
	};
}

afterEach(() => jest.restoreAllMocks());

describe('AlbumYoutubeService, a YouTube Music-link (AC-1, AC-2, AC-8)', () => {
	it('egyértelmű találatnál kitölti a mezőt, de nem ment', async () => {
		const { service, formGroup, form, state } = setup({ saved: null });

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', playlistId: PLAYLIST }))
		);

		await service.findOnYoutubeMusic();

		expect(state.matchYoutube$).toHaveBeenCalledWith({
			artist: 'Opeth',
			name: 'Orchid',
			year: 1995,
			albumUid: null,
		});
		expect(formGroup.value.youtubeMusic).toBe(LINK);
		expect(form.markFormChanged).toHaveBeenCalled();
		expect(state.dispatchAddEntityAction).not.toHaveBeenCalled();
		expect(state.dispatchUpdateEntityAction).not.toHaveBeenCalled();
		expect(state.applyYoutubeTrackIds$).not.toHaveBeenCalled();
		expect(service.loading()).toBe(false);
	});

	it('a kitöltött mezőt nem cseréli, és nem is keres', async () => {
		const { service, formGroup, state } = setup({ youtubeMusic: 'valami' });

		await service.findOnYoutubeMusic();

		expect(state.matchYoutube$).not.toHaveBeenCalled();
		expect(formGroup.value.youtubeMusic).toBe('valami');
		expect(service.message()?.key).toBe(
			'ui.albumForm.youtube-music-already-filled'
		);
	});

	it('közelítő találatnál legfeljebb 5 jelöltet mutat; a választott kerül a mezőbe', async () => {
		const { service, formGroup, state } = setup({ saved: null });
		const six = Array.from({ length: 6 }, (_, at) =>
			candidate(`OLAK5uy_${at}`)
		);

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'unsure', candidates: six }))
		);

		await service.findOnYoutubeMusic();

		expect(service.candidates()).toHaveLength(5);
		expect(formGroup.value.youtubeMusic).toBe('');

		await service.chooseYoutubeCandidate(service.candidates()[2]);

		expect(formGroup.value.youtubeMusic).toBe(
			'https://music.youtube.com/playlist?list=OLAK5uy_2'
		);
		expect(service.candidates()).toEqual([]);
	});

	it('a jelöltek bezárása a mezőt változatlanul hagyja', async () => {
		const { service, formGroup, state } = setup();

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'unsure', candidates: [candidate(PLAYLIST)] }))
		);
		await service.findOnYoutubeMusic();
		service.closeYoutubeCandidates();

		expect(service.candidates()).toEqual([]);
		expect(formGroup.value.youtubeMusic).toBe('');
	});

	it.each([
		[
			of(answer({ status: 'none' })),
			'ui.albumForm.youtube-music-not-found',
		],
		[
			throwError(() => ({ code: 'functions/resource-exhausted' })),
			'ui.albumForm.youtube-quota',
		],
		[
			throwError(() => ({ code: 'functions/unavailable' })),
			'ui.albumForm.youtube-error',
		],
	])(
		'a válaszhoz illő üzenetet mutat (%#), és a gomb újra használható',
		async (reply, key) => {
			const { service, state } = setup();

			state.matchYoutube$.mockReturnValue(reply as never);

			await service.findOnYoutubeMusic();

			expect(service.message()?.key).toBe(key);
			expect(service.loading()).toBe(false);
		}
	);

	it.each([
		[
			'matched',
			answer({
				status: 'matched',
				playlistId: 'OLAK5uy_otherOtherOtherOtherOtherOtherO',
				songs: [],
			}),
		],
		[
			'unsure',
			answer({ status: 'unsure', candidates: [candidate(PLAYLIST)] }),
		],
		['none', answer({})],
	])(
		'ha keresés közben kitöltötték a mezőt, a(z) %s válasz nem írja felül (FR-002)',
		async (_kind, reply) => {
			const { service, formGroup, form, state } = setup();
			const pending = new Subject<YoutubeAlbumMatchResponse>();

			state.matchYoutube$.mockReturnValue(pending as never);

			const search = service.findOnYoutubeMusic();

			formGroup.controls.youtubeMusic.setValue(LINK);
			pending.next(reply);
			pending.complete();
			await search;

			expect(formGroup.value.youtubeMusic).toBe(LINK);
			expect(form.markFormChanged).not.toHaveBeenCalled();
			expect(service.songs()).toEqual([]);
			expect(service.candidates()).toEqual([]);
			expect(service.message()?.key).toBe(
				'ui.albumForm.youtube-music-already-filled'
			);
			expect(service.loading()).toBe(false);
		}
	);

	const rebuilt = (youtubeMusic: string) =>
		new FormGroup({
			artist: new FormControl({ name: 'Opeth', uid: 'artist-1' }),
			name: new FormControl('Orchid'),
			year: new FormControl<number | null>(1995),
			youtubeMusic: new FormControl(youtubeMusic),
			youtubeVideos: new FormControl<string | null>(null),
		});

	it('ha keresés közben a form újraépült egy kitöltött linkkel, a találat nem írja felül', async () => {
		const { service, form, state } = setup();
		const pending = new Subject<YoutubeAlbumMatchResponse>();
		const next = rebuilt(
			'https://music.youtube.com/playlist?list=OLAK5uy_savedSavedSavedSavedSavedSaved'
		);

		state.matchYoutube$.mockReturnValue(pending as never);

		const search = service.findOnYoutubeMusic();

		form.currentFormGroup.mockReturnValue(next);
		pending.next(
			answer({ status: 'matched', playlistId: PLAYLIST, songs: [] })
		);
		pending.complete();
		await search;

		expect(next.value.youtubeMusic).toContain('OLAK5uy_saved');
		expect(form.markFormChanged).not.toHaveBeenCalled();
		expect(service.message()?.key).toBe(
			'ui.albumForm.youtube-music-already-filled'
		);
	});

	it('ha keresés közben a form üresen épült újra, a találat az új formba kerül', async () => {
		const { service, form, state, formGroup } = setup({ saved: null });
		const pending = new Subject<YoutubeAlbumMatchResponse>();
		const next = rebuilt('');

		state.matchYoutube$.mockReturnValue(pending as never);

		const search = service.findOnYoutubeMusic();

		form.currentFormGroup.mockReturnValue(next);
		pending.next(answer({ status: 'matched', playlistId: PLAYLIST }));
		pending.complete();
		await search;

		expect(next.value.youtubeMusic).toBe(LINK);
		expect(formGroup.value.youtubeMusic).toBe('');
	});

	it('futó keresés alatt a második nyomás nem indít új keresést (FR-011)', async () => {
		const { service, state } = setup();
		const pending = new Subject<YoutubeAlbumMatchResponse>();

		state.matchYoutube$.mockReturnValue(pending as never);

		const first = service.findOnYoutubeMusic();

		await service.findOnYoutubeMusic();
		expect(state.matchYoutube$).toHaveBeenCalledTimes(1);

		pending.next(answer({}));
		pending.complete();
		await first;
	});

	it.each([
		[{ admin: true, permitted: false }, true],
		[{ admin: false, permitted: true }, true],
		[{ admin: false, permitted: false }, false],
	])('canSearchYoutube %j → %s (AC-7)', (options, expected) => {
		const { service, authorization } = setup(options);

		expect(service.canSearchYoutube()).toBe(expected);

		if (!options.admin) {
			expect(authorization.hasPermission).toHaveBeenCalledWith(
				'updateAlbumEntity'
			);
		}
	});
});

describe('AlbumYoutubeService, a számok párosítása (AC-3)', () => {
	const SONGS = [
		song('t1'),
		song('t2'),
		song('t3', {
			existingId: 'ccccccccccc',
			video: null,
			selectable: false,
		}),
		song('t4', { video: null, selectable: false }),
	];

	async function opened() {
		const context = setup();

		context.state.matchYoutube$.mockReturnValue(
			of(
				answer({
					status: 'matched',
					playlistId: PLAYLIST,
					songs: SONGS,
				})
			)
		);
		await context.service.findOnYoutubeMusic();

		return context;
	}

	it('mentett albumnál megnyitja az összevetést minden választható sorral bejelölve', async () => {
		const { service } = await opened();

		expect(service.songs()).toEqual(SONGS);
		expect([...service.ticked()]).toEqual(['t1', 't2']);
	});

	it('mentetlen albumnál nem nyitja meg', async () => {
		const { service, state } = setup({ saved: null });

		state.matchYoutube$.mockReturnValue(
			of(
				answer({
					status: 'matched',
					playlistId: PLAYLIST,
					songs: SONGS,
				})
			)
		);
		await service.findOnYoutubeMusic();

		expect(service.songs()).toEqual([]);
	});

	it('kitöltött YouTube Music-listánál mentett albumon keresés nélkül azzal párosít', async () => {
		const { service, formGroup, form, state } = setup({
			youtubeMusic: LINK,
		});

		state.matchYoutube$.mockReturnValue(
			of(
				answer({
					status: 'matched',
					playlistId: PLAYLIST,
					songs: SONGS,
				})
			)
		);
		await service.findOnYoutubeMusic();

		expect(state.matchYoutube$).toHaveBeenCalledWith(
			expect.objectContaining({
				albumUid: 'album-1',
				playlistId: PLAYLIST,
			})
		);
		expect(service.songs()).toEqual(SONGS);
		expect(formGroup.value.youtubeMusic).toBe(LINK);
		expect(form.markFormChanged).not.toHaveBeenCalled();
		expect(service.message()).toBeNull();
		expect(service.loading()).toBe(false);
	});

	it('kitöltött listánál mentetlen albumon csak jelez, nem hív', async () => {
		const { service, state } = setup({ youtubeMusic: LINK, saved: null });

		await service.findOnYoutubeMusic();

		expect(state.matchYoutube$).not.toHaveBeenCalled();
		expect(service.message()?.key).toBe(
			'ui.albumForm.youtube-music-already-filled'
		);
	});

	it('nem YouTube Music-albumlistánál (PL…) mentett albumon is csak jelez', async () => {
		const { service, state } = setup({
			youtubeMusic:
				'https://www.youtube.com/playlist?list=PLabcdefghijklmnop',
		});

		await service.findOnYoutubeMusic();

		expect(state.matchYoutube$).not.toHaveBeenCalled();
		expect(service.message()?.key).toBe(
			'ui.albumForm.youtube-music-already-filled'
		);
	});

	it('mentett albumnál saját szám nélkül jelez, és nem nyit ablakot', async () => {
		const { service, state, formGroup } = setup();

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', playlistId: PLAYLIST, songs: [] }))
		);
		await service.findOnYoutubeMusic();

		expect(formGroup.value.youtubeMusic).toBe(LINK);
		expect(service.songs()).toEqual([]);
		expect(service.message()?.key).toBe('ui.albumForm.youtube-songs-none');
	});

	it('kitöltött listával párosítva is jelez, ha nincs saját szám', async () => {
		const { service, state } = setup({ youtubeMusic: LINK });

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', playlistId: PLAYLIST, songs: [] }))
		);
		await service.findOnYoutubeMusic();

		expect(service.message()?.key).toBe('ui.albumForm.youtube-songs-none');
	});

	it('mentett albumnál, ha a számokat nem sikerült beolvasni, a lista bekerül és újrapróbálásra kér', async () => {
		const { service, state, formGroup } = setup();

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', playlistId: PLAYLIST, songs: null }))
		);
		await service.findOnYoutubeMusic();

		expect(formGroup.value.youtubeMusic).toBe(LINK);
		expect(service.songs()).toEqual([]);
		expect(service.message()?.key).toBe('ui.albumForm.youtube-songs-retry');
	});

	it('mentetlen albumnál a számok nélküli találat nem kér újrapróbálást', async () => {
		const { service, state, formGroup } = setup({ saved: null });

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', playlistId: PLAYLIST, songs: null }))
		);
		await service.findOnYoutubeMusic();

		expect(formGroup.value.youtubeMusic).toBe(LINK);
		expect(service.message()).toBeNull();
	});

	it('a választott jelöltnél mentett albumra lekéri az összevetést', async () => {
		const { service, state } = setup();

		state.matchYoutube$
			.mockReturnValueOnce(
				of(
					answer({
						status: 'unsure',
						candidates: [candidate(PLAYLIST)],
					})
				)
			)
			.mockReturnValueOnce(
				of(
					answer({
						status: 'matched',
						playlistId: PLAYLIST,
						songs: SONGS,
					})
				)
			);

		await service.findOnYoutubeMusic();
		await service.chooseYoutubeCandidate(service.candidates()[0]);

		expect(state.matchYoutube$).toHaveBeenLastCalledWith(
			expect.objectContaining({
				albumUid: 'album-1',
				playlistId: PLAYLIST,
			})
		);
		expect(service.songs()).toEqual(SONGS);
	});

	it('a nem választható sort nem lehet bejelölni', async () => {
		const { service } = await opened();

		service.toggleYoutubeSong('t3');
		service.toggleYoutubeSong('t1');

		expect([...service.ticked()]).toEqual(['t2']);
	});

	it('csak a bejelölt párokat küldi, youtubeMusicVideoId néven, és bezár a sikeres mentés után (#145, AC-4)', async () => {
		const { service, state } = await opened();

		state.applyYoutubeTrackIds$.mockReturnValue(
			of({ written: 1, skipped: 0 })
		);
		service.toggleYoutubeSong('t2');
		await service.confirmYoutubeSongs();

		expect(state.applyYoutubeTrackIds$).toHaveBeenCalledWith({
			albumUid: 'album-1',
			playlistId: PLAYLIST,
			pairs: [
				{ trackUid: 't1', youtubeMusicVideoId: SONGS[0].video?.id },
			],
		});
		expect(service.songs()).toEqual([]);
		expect(service.message()).toEqual({
			key: 'ui.albumForm.youtube-songs-saved',
			success: true,
		});
	});

	it('a kihagyottakat számmal jelzi', async () => {
		const { service, state } = await opened();

		state.applyYoutubeTrackIds$.mockReturnValue(
			of({ written: 1, skipped: 1 })
		);
		await service.confirmYoutubeSongs();

		expect(service.message()).toEqual({
			key: 'ui.albumForm.youtube-songs-partly',
			params: { written: 1, skipped: 1 },
		});
	});

	it('sikertelen mentésnél nyitva hagyja a listát a jelölésekkel', async () => {
		const { service, state } = await opened();

		state.applyYoutubeTrackIds$.mockReturnValue(
			throwError(() => ({ code: 'functions/unavailable' })) as never
		);
		await service.confirmYoutubeSongs();

		expect(service.songs()).toEqual(SONGS);
		expect([...service.ticked()]).toEqual(['t1', 't2']);
		expect(service.message()?.key).toBe(
			'ui.albumForm.youtube-songs-save-failed'
		);
		expect(service.loading()).toBe(false);
	});
});

describe('AlbumYoutubeService, az album videói (AC-4, AC-8)', () => {
	const EXISTING = 'dQw4w9WgXcQ';

	it('az albumra keres, és a listán már szereplőt megjelöli', async () => {
		const { service, state } = setup({
			youtubeVideos: `https://youtu.be/${EXISTING}`,
		});

		state.searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video(EXISTING), video('aaaaaaaaaaa')] })
		);
		await service.searchYoutubeVideos();

		expect(state.searchYoutubeVideos$).toHaveBeenCalledWith({
			artist: 'Opeth',
			album: 'Orchid',
		});
		expect(service.videoPickerOpen()).toBe(true);
		expect(service.videoQuery()).toBe('Opeth Orchid');
		expect(
			service.videoRows().map((row) => [row.id, row.alreadyIn])
		).toEqual([
			[EXISTING, true],
			['aaaaaaaaaaa', false],
		]);
	});

	it('a választottakat ismétlés nélkül a lista végére fűzi, és nem ment', async () => {
		const { service, formGroup, form, state } = setup({
			youtubeVideos: `https://youtu.be/${EXISTING}\nnem link`,
		});

		state.searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video('aaaaaaaaaaa'), video('bbbbbbbbbbb')] })
		);
		await service.searchYoutubeVideos();
		service.addYoutubeVideos([
			'aaaaaaaaaaa',
			EXISTING,
			'bbbbbbbbbbb',
			'aaaaaaaaaaa',
		]);

		expect(formGroup.value.youtubeVideos).toBe(
			[
				`https://youtu.be/${EXISTING}`,
				'nem link',
				'https://www.youtube.com/watch?v=aaaaaaaaaaa',
				'https://www.youtube.com/watch?v=bbbbbbbbbbb',
			].join('\n')
		);
		expect(form.markFormChanged).toHaveBeenCalled();
		expect(service.videoPickerOpen()).toBe(false);
		expect(state.dispatchUpdateEntityAction).not.toHaveBeenCalled();
	});

	it('üres mezőbe is beírja', async () => {
		const { service, formGroup } = setup();

		service.addYoutubeVideos(['aaaaaaaaaaa']);

		expect(formGroup.value.youtubeVideos).toBe(
			'https://www.youtube.com/watch?v=aaaaaaaaaaa'
		);
	});

	it.each([
		[of({ videos: [] }), 'ui.albumForm.youtube-videos-not-found'],
		[
			throwError(() => ({ code: 'functions/resource-exhausted' })),
			'ui.albumForm.youtube-quota',
		],
		[throwError(() => new Error('x')), 'ui.albumForm.youtube-error'],
	])('a videókeresés üzenete (%#)', async (reply, key) => {
		const { service, state } = setup();

		state.searchYoutubeVideos$.mockReturnValue(reply as never);
		await service.searchYoutubeVideos();

		expect(service.videoMessage()).toBe(key);
		expect(service.videoLoading()).toBe(false);
	});

	it('futó videókeresés alatt nem indít újat (FR-011)', async () => {
		const { service, state } = setup();
		const pending = new Subject<{ videos: YoutubeVideoResult[] }>();

		state.searchYoutubeVideos$.mockReturnValue(pending as never);

		const first = service.searchYoutubeVideos();

		await service.searchYoutubeVideos();
		expect(state.searchYoutubeVideos$).toHaveBeenCalledTimes(1);

		pending.next({ videos: [] });
		pending.complete();
		await first;
	});
});

describe('AlbumYoutubeService, a Topic-csatorna albuma (#146, AC-2)', () => {
	const CHANNEL = 'UCNyfN_GOddzaxl50rXt14Yw';
	const TOPIC = {
		kind: 'topic' as const,
		channelId: CHANNEL,
		album: 'Orchid',
	};
	const SONGS = [song('t1'), song('t2')];
	const topicCandidate = (album: string): YoutubeAlbumSuggestion => ({
		source: { kind: 'topic', channelId: CHANNEL, album },
		playlistId: null,
		title: album,
		channel: 'Opeth - Topic',
		thumbnailUrl: null,
		itemCount: 7,
		url: 'https://music.youtube.com/watch?v=aaaaaaaaaaa',
		score: 0.8,
	});

	it('mentett albumnál a biztos találat megnyitja az összevetést, a mezőhöz nem nyúl', async () => {
		const { service, formGroup, form, state } = setup();

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', source: TOPIC, songs: SONGS }))
		);

		await service.findOnYoutubeMusic();

		expect(service.songs()).toEqual(SONGS);
		expect([...service.ticked()]).toEqual(['t1', 't2']);
		expect(formGroup.value.youtubeMusic).toBe('');
		expect(form.markFormChanged).not.toHaveBeenCalled();
		expect(service.message()).toBeNull();
	});

	it('a Topic-találat listáját az üres mezőbe teszi, és az összevetést is megnyitja', async () => {
		const { service, formGroup, form, state } = setup();
		const LIST = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';

		state.matchYoutube$.mockReturnValue(
			of(
				answer({
					status: 'matched',
					source: TOPIC,
					playlistId: LIST,
					songs: SONGS,
				})
			)
		);

		await service.findOnYoutubeMusic();

		expect(formGroup.value.youtubeMusic).toBe(
			`https://music.youtube.com/playlist?list=${LIST}`
		);
		expect(form.markFormChanged).toHaveBeenCalled();
		expect(service.songs()).toEqual(SONGS);
	});

	it('a választott Topic-jelölt listája is a mezőbe kerül', async () => {
		const { service, formGroup, state } = setup();
		const chosen = topicCandidate('Orchid (Remastered)');
		const LIST = 'OLAK5uy_mPNUD1K5VQ7geFidDjrUcJ-SGxZj4FaS8';

		state.matchYoutube$
			.mockReturnValueOnce(
				of(answer({ status: 'unsure', candidates: [chosen] }))
			)
			.mockReturnValueOnce(
				of(
					answer({
						status: 'matched',
						source: chosen.source,
						playlistId: LIST,
						songs: SONGS,
					})
				)
			);

		await service.findOnYoutubeMusic();
		await service.chooseYoutubeCandidate(service.candidates()[0]);

		expect(formGroup.value.youtubeMusic).toBe(
			`https://music.youtube.com/playlist?list=${LIST}`
		);
	});

	it('mentetlen albumnál azt mondja, hogy előbb mentse az albumot', async () => {
		const { service, formGroup, form, state } = setup({ saved: null });

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', source: TOPIC, songs: null }))
		);

		await service.findOnYoutubeMusic();

		expect(service.songs()).toEqual([]);
		expect(formGroup.value.youtubeMusic).toBe('');
		expect(form.markFormChanged).not.toHaveBeenCalled();
		expect(service.message()).toEqual({
			key: 'ui.albumForm.youtube-music-save-first',
		});
	});

	it('ha a számokat nem sikerült beolvasni, hibát mutat, a mezőhöz nem nyúl', async () => {
		const { service, formGroup, state } = setup();

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', source: TOPIC, songs: null }))
		);

		await service.findOnYoutubeMusic();

		expect(formGroup.value.youtubeMusic).toBe('');
		expect(service.message()).toEqual({
			key: 'ui.albumForm.youtube-error',
		});
	});

	it('a választott Topic-jelöltet a forrásával kéri le, a mező üres marad', async () => {
		const { service, formGroup, state } = setup();
		const chosen = topicCandidate('Orchid (Remastered)');

		state.matchYoutube$
			.mockReturnValueOnce(
				of(
					answer({
						status: 'unsure',
						candidates: [chosen, topicCandidate('Orchid (Live)')],
					})
				)
			)
			.mockReturnValueOnce(
				of(
					answer({
						status: 'matched',
						source: chosen.source,
						songs: SONGS,
					})
				)
			);

		await service.findOnYoutubeMusic();
		await service.chooseYoutubeCandidate(service.candidates()[0]);

		expect(state.matchYoutube$).toHaveBeenLastCalledWith({
			artist: 'Opeth',
			name: 'Orchid',
			year: 1995,
			albumUid: 'album-1',
			source: chosen.source,
		});
		expect(service.candidates()).toEqual([]);
		expect(service.songs()).toEqual(SONGS);
		expect(formGroup.value.youtubeMusic).toBe('');
	});

	it('mentetlen albumnál a Topic-jelölt választása csak üzenetet ad', async () => {
		const { service, state } = setup({ saved: null });

		state.matchYoutube$.mockReturnValue(
			of(
				answer({
					status: 'unsure',
					candidates: [topicCandidate('Orchid (Live)')],
				})
			)
		);

		await service.findOnYoutubeMusic();
		await service.chooseYoutubeCandidate(service.candidates()[0]);

		expect(state.matchYoutube$).toHaveBeenCalledTimes(1);
		expect(service.message()).toEqual({
			key: 'ui.albumForm.youtube-music-save-first',
		});
	});

	it('a mentés a forrást küldi, amivel a számok párosultak, a párokat youtubeMusicVideoId néven (#145, AC-4)', async () => {
		const { service, state } = setup();

		state.matchYoutube$.mockReturnValue(
			of(answer({ status: 'matched', source: TOPIC, songs: SONGS }))
		);
		state.applyYoutubeTrackIds$.mockReturnValue(
			of({ written: 2, skipped: 0 })
		);

		await service.findOnYoutubeMusic();
		await service.confirmYoutubeSongs();

		expect(state.applyYoutubeTrackIds$).toHaveBeenCalledWith({
			albumUid: 'album-1',
			source: TOPIC,
			pairs: [
				{ trackUid: 't1', youtubeMusicVideoId: SONGS[0].video?.id },
				{ trackUid: 't2', youtubeMusicVideoId: SONGS[1].video?.id },
			],
		});
	});

	it('a jelölt kulcsa a forrásból jön: Topic-albumnál csatorna és album, listánál a lista', () => {
		const { service } = setup();

		expect(service.candidateKey(topicCandidate('Orchid'))).toBe(
			`${CHANNEL}|Orchid`
		);
		expect(service.candidateKey(candidate(PLAYLIST))).toBe(PLAYLIST);
	});
});
