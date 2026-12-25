import {
	genreOf,
	provideGenreTesting,
} from '@music-collection/domain/genre/testing';
import { provideI18nTesting } from '@music-collection/core/i18n/testing';
import { NEVER, of, throwError } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import { provideRouter } from '@angular/router';
import {
	AlbumEntity,
	AlbumFormParams,
	AlbumStateService,
	AlbumUtilService,
	ArtistStateService,
	AuthorizationService,
	DocumentStateService,
	GenreEntity,
	SpotifyCredentialsMissingError,
	SpotifyCredentialsStore,
} from '@music-collection/api';

import { AlbumFormService } from './album-form.service';

const artist = { name: 'Arch Enemy', uid: 'artist-1' };

const albumOf = (uid: string, name: string) =>
	({ artist, name, uid }) as unknown as AlbumEntity;

const createFormGroup = (album: AlbumEntity | undefined) =>
	new FormGroup({
		artist: new FormControl(album?.artist ?? artist),
		genre: new FormControl(album?.genre ?? null),
		name: new FormControl(album?.name ?? ''),
		spotify: new FormControl(''),
		styles: new FormControl([]),
		year: new FormControl<number | null>(null),
	});

function setup(
	catalog: AlbumEntity[],
	edited: AlbumEntity | undefined,
	taxonomy: GenreEntity[] = [],
	state: Record<string, jest.Mock> = {}
): AlbumFormService {
	TestBed.configureTestingModule({
		providers: [
			provideI18nTesting(),
			provideGenreTesting(taxonomy),
			AlbumFormService,
			provideRouter([]),
			{
				provide: AlbumStateService,
				useValue: {
					selectEntities$: jest.fn(() => of(catalog)),
					dispatchListEntitiesAction: jest.fn(),
					selectEntityById$: jest.fn(() => of(edited)),
					dispatchAddEntityAction: jest.fn(),
					dispatchUpdateEntityAction: jest.fn(),
					...state,
				},
			},
			{
				provide: AlbumUtilService,
				useValue: { createFormGroup: jest.fn(createFormGroup) },
			},
			{
				provide: AuthorizationService,
				useValue: {
					hasPermission: jest.fn(() => true),
					hasRole: jest.fn(() => false),
				},
			},
			{
				provide: ArtistStateService,
				useValue: {
					selectEntities$: jest.fn(() => of([])),
					dispatchListEntitiesAction: jest.fn(),
					selectSearchResult$: jest.fn(() => of([])),
				},
			},
			{
				provide: DocumentStateService,
				useValue: { selectSearchResult$: jest.fn(() => of([])) },
			},
		],
	});

	return TestBed.inject(AlbumFormService);
}

const start = (service: AlbumFormService): AlbumFormParams => {
	let params!: AlbumFormParams;

	service.init$().subscribe((value) => (params = value));

	return params;
};

/**
 * The params as they stand right now. Editing the form emits a fresh set, so
 * a test that changes a field has to ask again rather than hold the first one.
 */
const track = (service: AlbumFormService): (() => AlbumFormParams) => {
	let params!: AlbumFormParams;

	service.init$().subscribe((value) => (params = value));

	return () => params;
};

describe('AlbumFormService', () => {
	it('should be created', () => {
		expect(setup([], undefined)).toBeTruthy();
	});

	describe('a title the artist already carries twice', () => {
		const edited = albumOf('album-1', 'Burning Bridges');
		// The Discogs import filed the same record a second time.
		const twin = albumOf('album-2', 'Burning Bridges (2)');

		it('names the twin without refusing the album', () => {
			const service = setup([edited, twin], edited);
			const params = start(service);

			expect(service.duplicate()).toEqual({
				blocking: false,
				name: 'Burning Bridges (2)',
				uid: 'album-2',
			});
			// Refusing it would lock the album out of every other edit.
			expect(params.formGroup.valid).toBe(true);
		});

		it('refuses a title typed into another clash', () => {
			const service = setup(
				[edited, twin, albumOf('album-3', 'Wages of Sin')],
				edited
			);
			const params = start(service);

			params.formGroup.controls['name'].setValue('The Wages Of Sin');

			expect(service.duplicate()).toEqual({
				blocking: true,
				name: 'Wages of Sin',
				uid: 'album-3',
			});
			expect(params.formGroup.valid).toBe(false);
		});
	});

	it('leaves a title the artist does not carry alone', () => {
		const edited = albumOf('album-1', 'Burning Bridges');
		const service = setup([edited, albumOf('album-2', 'Doomsday')], edited);

		start(service);

		expect(service.duplicate()).toBeNull();
	});
	describe('the styles a genre offers', () => {
		const taxonomy = [
			genreOf('Rock', ['Thrash', 'Heavy Metal']),
			genreOf('Jazz', ['Bebop', 'Fusion']),
		];

		it('narrows the list to the genre just picked', () => {
			const params = track(setup([], undefined, taxonomy));

			params().formGroup.controls['genre'].setValue('Rock');

			expect(params().styleList).toEqual(['Thrash', 'Heavy Metal']);
		});

		it('lets go of the styles of the genre before it', () => {
			const params = track(setup([], undefined, taxonomy));
			const formGroup = params().formGroup;

			formGroup.controls['genre'].setValue('Rock');
			formGroup.controls['styles'].setValue(['Thrash']);
			formGroup.controls['genre'].setValue('Jazz');

			expect(formGroup.controls['styles'].value).toEqual([]);
			expect(params().styleList).toEqual(['Bebop', 'Fusion']);
		});
	});
});

describe('AlbumFormService, Spotify search', () => {
	const edited = albumOf('album-1', 'Burning Bridges');
	const ID = '4LH4d3cOWNNsVw41Gqt2kv';
	const LINK = `https://open.spotify.com/album/${ID}`;
	const matched = {
		status: 'matched',
		spotifyAlbumId: ID,
		candidates: [],
		songs: null,
	};

	function search(response: jest.Mock) {
		const service = setup([edited], edited, [], {
			matchSpotify$: response,
		});
		const params = track(service);
		const state = TestBed.inject(AlbumStateService) as unknown as Record<
			string,
			jest.Mock
		>;

		return { params, service, state };
	}

	it('fills the Spotify field with the link of an exact match and leaves the saving to the admin (AC-1)', async () => {
		const response = jest.fn(() => of(matched));
		const { params, service, state } = search(response);

		await service.findOnSpotify();

		expect(response).toHaveBeenCalledWith({
			artist: 'Arch Enemy',
			name: 'Burning Bridges',
			year: null,
			albumUid: 'album-1',
		});
		expect(params().formGroup.controls['spotify'].value).toBe(LINK);
		expect(params().formGroup.dirty).toBe(true);
		expect(service.spotifyMessage()).toBeNull();
		expect(state['dispatchUpdateEntityAction']).not.toHaveBeenCalled();
		expect(state['dispatchAddEntityAction']).not.toHaveBeenCalled();
	});

	it('leaves a filled Spotify field alone and does not even ask Spotify (AC-3)', async () => {
		const response = jest.fn(() => of(matched));
		const { params, service } = search(response);

		params().formGroup.controls['spotify'].setValue(
			'https://open.spotify.com/album/0000000000000000000000'
		);
		await service.findOnSpotify();

		expect(response).not.toHaveBeenCalled();
		expect(params().formGroup.controls['spotify'].value).toBe(
			'https://open.spotify.com/album/0000000000000000000000'
		);
		expect(service.spotifyMessage()).toBe(
			'ui.albumForm.spotify-already-filled'
		);
	});

	it('says so when Spotify has no such album, and can be pressed again (AC-7)', async () => {
		const response = jest
			.fn()
			.mockReturnValueOnce(
				of({
					status: 'none',
					spotifyAlbumId: null,
					candidates: [],
					songs: null,
				})
			)
			.mockReturnValueOnce(of(matched));
		const { params, service } = search(response);

		await service.findOnSpotify();

		expect(service.spotifyMessage()).toBe('ui.albumForm.spotify-not-found');
		expect(service.spotifyLoading()).toBe(false);
		expect(params().formGroup.controls['spotify'].value).toBe('');

		await service.findOnSpotify();

		expect(response).toHaveBeenCalledTimes(2);
		expect(service.spotifyMessage()).toBeNull();
		expect(params().formGroup.controls['spotify'].value).toBe(LINK);
	});

	it('shows an error message when the lookup fails, and can be pressed again (AC-7)', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation();
		const response = jest.fn(() => throwError(() => new Error('down')));
		const { service } = search(response);

		await service.findOnSpotify();

		expect(service.spotifyMessage()).toBe('ui.albumForm.spotify-error');
		expect(service.spotifyLoading()).toBe(false);

		spy.mockRestore();
	});

	it('asks for patience when Spotify asks for a pause (AC-7)', async () => {
		const spy = jest.spyOn(console, 'error').mockImplementation();
		const response = jest.fn(() =>
			throwError(() => ({ code: 'functions/resource-exhausted' }))
		);
		const { service } = search(response);

		await service.findOnSpotify();

		expect(service.spotifyMessage()).toBe(
			'ui.albumForm.spotify-rate-limited'
		);

		spy.mockRestore();
	});

	it('does nothing while the first lookup is still running (AC-7)', () => {
		const response = jest.fn(() => NEVER);
		const { service } = search(response);

		void service.findOnSpotify();
		void service.findOnSpotify();

		expect(service.spotifyLoading()).toBe(true);
		expect(response).toHaveBeenCalledTimes(1);
	});

	it('does nothing without a title or an artist', async () => {
		const response = jest.fn(() => of(matched));
		const { params, service } = search(response);

		params().formGroup.controls['name'].setValue('');
		await service.findOnSpotify();

		expect(response).not.toHaveBeenCalled();
	});
});

describe('AlbumFormService, Spotify candidates', () => {
	const edited = albumOf('album-1', 'Burning Bridges');
	const CHOSEN = '0000000000000000000000';
	const unsure = {
		status: 'unsure',
		spotifyAlbumId: null,
		candidates: [
			{
				id: CHOSEN,
				name: 'Burning Bridges (Live)',
				artists: ['Arch Enemy'],
				releaseDate: '1999',
				url: `https://open.spotify.com/album/${CHOSEN}`,
				score: 0.7,
			},
		],
		songs: null,
	};

	function search() {
		const response = jest.fn(() => of(unsure));
		const service = setup([edited], edited, [], {
			matchSpotify$: response,
		});
		const params = track(service);

		return { params, service, response };
	}

	it('lists the near matches and leaves the field untouched (AC-4)', async () => {
		const { params, service } = search();

		await service.findOnSpotify();

		expect(service.spotifyCandidates()).toEqual(unsure.candidates);
		expect(params().formGroup.controls['spotify'].value).toBe('');
		expect(service.spotifyMessage()).toBeNull();
	});

	it('puts the chosen candidate into the field and closes the list (AC-4)', async () => {
		const { params, service } = search();

		await service.findOnSpotify();
		service.chooseSpotifyCandidate(CHOSEN);

		expect(params().formGroup.controls['spotify'].value).toBe(
			`https://open.spotify.com/album/${CHOSEN}`
		);
		expect(params().formGroup.dirty).toBe(true);
		expect(service.spotifyCandidates()).toEqual([]);
	});

	it('leaves the field unchanged when the list is closed (AC-4)', async () => {
		const { params, service } = search();

		await service.findOnSpotify();
		service.closeSpotifyCandidates();

		expect(service.spotifyCandidates()).toEqual([]);
		expect(params().formGroup.controls['spotify'].value).toBe('');
		expect(params().formGroup.dirty).toBe(false);
	});

	it('ignores a choice that is not on the list', async () => {
		const { params, service } = search();

		await service.findOnSpotify();
		service.chooseSpotifyCandidate('1111111111111111111111');

		expect(params().formGroup.controls['spotify'].value).toBe('');
	});
});

describe('AlbumFormService, Spotify songs', () => {
	const edited = albumOf('album-1', 'Burning Bridges');
	const ID = '4LH4d3cOWNNsVw41Gqt2kv';
	const pair = (
		trackUid: string,
		overrides: Record<string, unknown> = {}
	) => ({
		trackUid,
		index: 1,
		name: `Song ${trackUid}`,
		existingId: null,
		spotifyTrack: { id: `sp-${trackUid}`, name: `Song ${trackUid}` },
		selectable: true,
		...overrides,
	});
	const SONGS = [
		pair('t1'),
		pair('t2'),
		pair('t3', { existingId: 'old', selectable: false }),
		pair('t4', { spotifyTrack: null, selectable: false }),
	];
	const matched = {
		status: 'matched',
		spotifyAlbumId: ID,
		candidates: [],
		songs: SONGS,
	};

	function search(
		album: typeof edited | null = edited,
		apply = jest.fn(() => of({ written: 2, skipped: 0 }))
	) {
		const match = jest.fn(() => of(matched));
		const service = setup([edited], album ?? undefined, [], {
			matchSpotify$: match,
			applySpotifyTrackIds$: apply,
		});

		const params = track(service);

		return { service, match, apply, params };
	}

	it('holds the pairs of a saved album after a match (AC-5)', async () => {
		const { service } = search();

		await service.findOnSpotify();

		expect(service.spotifySongs()).toEqual(SONGS);
	});

	it('gives an unsaved album no song comparison (AC-5)', async () => {
		const { service, match, params } = search(null);

		params().formGroup.patchValue({
			name: 'Burning Bridges',
			artist: { name: 'Arch Enemy' },
		});
		await service.findOnSpotify();

		expect(match).toHaveBeenCalledWith(
			expect.objectContaining({ albumUid: null })
		);
		expect(service.spotifySongs()).toEqual([]);
	});

	it('ticks the selectable pairs only, and a pair with an id cannot be ticked (AC-5)', async () => {
		const { service } = search();

		await service.findOnSpotify();

		expect(service.spotifyTicked()).toEqual(new Set(['t1', 't2']));

		service.toggleSpotifySong('t3');
		service.toggleSpotifySong('t4');
		expect(service.spotifyTicked()).toEqual(new Set(['t1', 't2']));

		service.toggleSpotifySong('t2');
		expect(service.spotifyTicked()).toEqual(new Set(['t1']));
	});

	it('saves only the ticked pairs and reports it (AC-5)', async () => {
		const { service, apply } = search();

		await service.findOnSpotify();
		service.toggleSpotifySong('t2');
		await service.confirmSpotifySongs();

		expect(apply).toHaveBeenCalledWith({
			albumUid: 'album-1',
			spotifyAlbumId: ID,
			pairs: [{ trackUid: 't1', spotifyTrackId: 'sp-t1' }],
		});
		expect(service.spotifySongs()).toEqual([]);
		expect(service.spotifyMessage()).toBe(
			'ui.albumForm.spotify-songs-saved'
		);
	});

	it('calls nothing when the comparison is cancelled (AC-5)', async () => {
		const { service, apply } = search();

		await service.findOnSpotify();
		service.closeSpotifySongs();

		expect(apply).not.toHaveBeenCalled();
		expect(service.spotifySongs()).toEqual([]);
	});

	it('asks for the songs of a chosen candidate with the album uid (AC-5)', async () => {
		const unsure = {
			status: 'unsure',
			spotifyAlbumId: null,
			candidates: [
				{
					id: ID,
					name: 'Burning Bridges (Live)',
					artists: ['Arch Enemy'],
					releaseDate: '1999',
					url: `https://open.spotify.com/album/${ID}`,
					score: 0.7,
				},
			],
			songs: null,
		};
		const match = jest
			.fn()
			.mockReturnValueOnce(of(unsure))
			.mockReturnValueOnce(of(matched));
		const service = setup([edited], edited, [], {
			matchSpotify$: match,
		});

		track(service);
		await service.findOnSpotify();
		await service.chooseSpotifyCandidate(ID);

		expect(match).toHaveBeenLastCalledWith(
			expect.objectContaining({ albumUid: 'album-1', spotifyAlbumId: ID })
		);
		expect(service.spotifySongs()).toEqual(SONGS);
	});
});

describe('AlbumFormService, Spotify keys (AC-8)', () => {
	const edited = albumOf('album-1', 'Burning Bridges');
	const KEYS = {
		clientId: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
		clientSecret: '0f9e8d7c6b5a49382716f5e4d3c2b1a0',
	};
	const none = {
		status: 'none',
		spotifyAlbumId: null,
		candidates: [],
		songs: null,
	};

	function search(match: jest.Mock) {
		localStorage.clear();

		const service = setup([edited], edited, [], { matchSpotify$: match });

		track(service);

		return service;
	}

	it('opens the key dialog instead of searching when the user has no keys yet', async () => {
		const match = jest.fn(() =>
			throwError(() => new SpotifyCredentialsMissingError())
		);
		const service = search(match);

		await service.findOnSpotify();

		expect(service.spotifyCredentialsOpen()).toBe(true);
		expect(service.spotifyMessage()).toBe(
			'ui.albumForm.spotify-credentials-missing'
		);
	});

	it('saves the keys, closes the dialog and runs the search again', async () => {
		const match = jest
			.fn()
			.mockReturnValueOnce(
				throwError(() => new SpotifyCredentialsMissingError())
			)
			.mockReturnValueOnce(of(none));
		const service = search(match);

		await service.findOnSpotify();
		await service.saveSpotifyCredentials(KEYS);

		expect(TestBed.inject(SpotifyCredentialsStore).credentials()).toEqual(
			KEYS
		);
		expect(service.spotifyCredentialsOpen()).toBe(false);
		expect(match).toHaveBeenCalledTimes(2);
		expect(service.spotifyMessage()).toBe('ui.albumForm.spotify-not-found');
	});

	it('does not save or close on an empty field', async () => {
		const match = jest.fn(() =>
			throwError(() => new SpotifyCredentialsMissingError())
		);
		const service = search(match);

		await service.findOnSpotify();
		await service.saveSpotifyCredentials({
			clientId: KEYS.clientId,
			clientSecret: ' ',
		});

		expect(service.spotifyCredentialsOpen()).toBe(true);
		expect(
			TestBed.inject(SpotifyCredentialsStore).credentials()
		).toBeNull();
		expect(match).toHaveBeenCalledTimes(1);
	});

	it('says the keys are wrong and reopens the dialog when Spotify refuses them', async () => {
		const refused = Object.assign(new Error('x'), {
			code: 'functions/failed-precondition',
		});
		const match = jest.fn(() => throwError(() => refused));
		const service = search(match);

		await service.findOnSpotify();

		expect(service.spotifyCredentialsOpen()).toBe(true);
		expect(service.spotifyMessage()).toBe(
			'ui.albumForm.spotify-credentials-rejected'
		);
	});

	it('cancelling the dialog calls nothing and keeps no keys', async () => {
		const match = jest.fn(() =>
			throwError(() => new SpotifyCredentialsMissingError())
		);
		const service = search(match);

		await service.findOnSpotify();
		service.closeSpotifyCredentials();

		expect(service.spotifyCredentialsOpen()).toBe(false);
		expect(match).toHaveBeenCalledTimes(1);
		expect(
			TestBed.inject(SpotifyCredentialsStore).credentials()
		).toBeNull();
	});

	it('lets the user open the dialog to change the keys', () => {
		const service = search(jest.fn(() => of(none)));

		service.openSpotifyCredentials();

		expect(service.spotifyCredentialsOpen()).toBe(true);
	});
});
