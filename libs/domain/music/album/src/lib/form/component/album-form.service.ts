import { combineLatest, firstValueFrom, Observable, ReplaySubject } from 'rxjs';
import { switchMap } from 'rxjs/operators';

import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import {
	activeGenres,
	AlbumEntity,
	AlbumEntityAdd,
	AlbumEntityUpdate,
	AlbumExternalField,
	AlbumExternalProfile,
	AlbumFormParams,
	AlbumPermissionsService,
	AlbumStateService,
	AlbumUtilService,
	ArtistEntity,
	ArtistStateService,
	AuthorizationService,
	DocumentEntity,
	DocumentStateService,
	EntityTypeEnum,
	FormatList,
	GenreEntity,
	liveDocuments,
	ReturnNavigationService,
	RoleNames,
	SearchParams,
	StyleName,
	styleOptions,
	stylesOfGenre,
	SpotifyAlbumSuggestion,
	SpotifyCredentials,
	SpotifyCredentialsMissingError,
	SpotifyCredentialsStore,
	SpotifySongPair,
} from '@music-collection/api';
import { isSameCatalogName } from '@music-collection/common/engine';
import { GenreEffect } from '@music-collection/domain/genre';
import {
	CatalogDuplicate,
	DUPLICATE_CATALOG_NAME,
	uniqueCatalogName,
} from '@music-collection/ui';

/** One field of the loaded album next to the form's current value. */
export interface AlbumExternalRow {
	current: string;
	field: AlbumExternalField;
	labelKey: string;
	loaded: string;
	/** Whether the loaded value goes into the form on apply. */
	selected: boolean;
	value: unknown;
}

/**
 * The loaded profile against the form, and where it came from. A second link
 * appears where one source filled in what the other left empty.
 */
export interface AlbumExternalComparison {
	/** Page of the source that filled in the gaps; null when there was one. */
	fillerSourceUrl: string | null;
	rows: AlbumExternalRow[];
	sourceUrl: string;
}

const EXTERNAL_FIELDS: { field: AlbumExternalField; labelKey: string }[] = [
	{ field: 'name', labelKey: 'ui.albumForm.title' },
	{ field: 'format', labelKey: 'ui.albumForm.format' },
	{ field: 'year', labelKey: 'ui.albumForm.year' },
	{ field: 'styles', labelKey: 'ui.albumForm.styles' },
	{ field: 'coverImageUrl', labelKey: 'ui.albumForm.cover-url' },
];

function isEmpty(value: unknown): boolean {
	return (
		value === null ||
		value === undefined ||
		value === '' ||
		(Array.isArray(value) && value.length === 0)
	);
}

function formatValue(value: unknown): string {
	if (isEmpty(value)) {
		return '';
	}
	if (value instanceof Date) {
		const pad = (part: number): string => String(part).padStart(2, '0');

		return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(
			value.getDate()
		)}`;
	}
	if (Array.isArray(value)) {
		return value.join(', ');
	}

	return String(value);
}

@Injectable()
export class AlbumFormService {
	private activatedRoute = inject(ActivatedRoute);
	private albumStateService = inject(AlbumStateService);
	private spotifyCredentialsStore = inject(SpotifyCredentialsStore);
	private albumUtilService = inject(AlbumUtilService);
	private artistStateService = inject(ArtistStateService);
	private authorizationService = inject(AuthorizationService);
	private componentUtil = inject(AlbumUtilService);
	private destroyRef = inject(DestroyRef);
	private documentStateService = inject(DocumentStateService);
	private genreEffect = inject(GenreEffect);
	private returnNavigation = inject(ReturnNavigationService);
	private router = inject(Router);

	private album!: AlbumEntity | undefined;
	/** Every album of the catalog, for the duplicate check on the title. */
	private catalogAlbums: AlbumEntity[] = [];
	private params!: AlbumFormParams;
	/** The taxonomy as it was last read; what the style list is narrowed by. */
	private taxonomy: GenreEntity[] = [];
	private params$$: ReplaySubject<AlbumFormParams>;

	/** The album this title collides with, blocking or not, or null. */
	public readonly duplicate = signal<CatalogDuplicate | null>(null);
	public readonly externalComparison = signal<AlbumExternalComparison | null>(
		null
	);
	public readonly externalError = signal<string | null>(null);
	public readonly externalLoading = signal(false);
	/**
	 * Whether this user may use the Spotify button: an admin, or whoever may
	 * edit albums. A plain value, not the `ngxPermissions` directive: an `@if`
	 * inside that directive never renders under zoneless change detection. The
	 * permissions are loaded before any admin page opens, so reading them once
	 * is enough.
	 */
	public readonly canMatchSpotify =
		this.authorizationService.hasRole(RoleNames.ADMIN) ||
		this.authorizationService.hasPermission(
			AlbumPermissionsService.updateAlbumEntity
		);
	/** Whether a Spotify lookup is running; a second press waits for it. */
	public readonly spotifyLoading = signal(false);
	/** The translation key of what the last Spotify lookup has to say. */
	public readonly spotifyMessage = signal<string | null>(null);
	/** Whether the dialog for the user's own Spotify keys is open. */
	public readonly spotifyCredentialsOpen = signal(false);
	/** Whether this user has entered their Spotify keys in this browser. */
	public readonly hasSpotifyCredentials =
		this.spotifyCredentialsStore.hasCredentials;
	/** The near matches Spotify offered; empty when no list is open. */
	public readonly spotifyCandidates = signal<SpotifyAlbumSuggestion[]>([]);
	/** The song comparison of a saved album; empty when no list is open. */
	public readonly spotifySongs = signal<SpotifySongPair[]>([]);
	/** The songs ticked for saving: only selectable ones can be in it. */
	public readonly spotifyTicked = signal<ReadonlySet<string>>(new Set());
	private spotifyAlbumId: string | null = null;

	public constructor() {
		this.params$$ = new ReplaySubject();

		// The catalog may arrive after the form is on screen, so the title is
		// checked again once it does.
		this.albumStateService
			.selectEntities$()
			.pipe(takeUntilDestroyed())
			.subscribe((albums) => {
				if (!albums.length) {
					this.albumStateService.dispatchListEntitiesAction();
				}
				this.catalogAlbums = albums;
				this.recheckName();
			});
	}

	/**
	 * The titles this album would collide with: the other albums of the
	 * artist it is being filed under. Two artists may each have a record
	 * called Destroyer, so the clash is only within one artist — and the
	 * artist is a form field, which is why the list is read on every check.
	 */
	private takenAlbums(): AlbumEntity[] {
		const artistUid = this.params?.formGroup.value['artist']?.uid;

		if (!artistUid) {
			return [];
		}

		return this.catalogAlbums.filter(
			(album) =>
				album.artist?.uid === artistUid && album.uid !== this.album?.uid
		);
	}

	private takenAlbumNames(): string[] {
		return this.takenAlbums().map((album) => album.name);
	}

	/**
	 * Asks the catalog about the title again and names what it collides with.
	 * The validator lets through the collision the album arrived in, so the
	 * report carries both kinds and says which this one is: a blocking clash
	 * the admin can still type their way out of, or a settled one only a merge
	 * in the catalog can end.
	 */
	private recheckName(): void {
		const control = this.params?.formGroup.controls['name'];

		if (!control) {
			return;
		}

		control.updateValueAndValidity({ emitEvent: false });

		const name = String(control.value ?? '');
		const twin = this.takenAlbums().find((album) =>
			isSameCatalogName(album.name, name)
		);

		this.duplicate.set(
			twin
				? {
						blocking: !!control.errors?.[DUPLICATE_CATALOG_NAME],
						name: twin.name,
						uid: twin.uid,
					}
				: null
		);
	}

	/** Puts the selected loaded values into the form; saving stays manual. */
	public applyExternal(): void {
		const comparison = this.externalComparison();
		if (!comparison) {
			return;
		}
		const patch = Object.fromEntries(
			comparison.rows
				.filter((row) => row.selected)
				.map((row) => [row.field, row.value])
		);
		this.params.formGroup.patchValue(patch);
		this.params.formGroup.markAsDirty();
		this.externalComparison.set(null);
		this.params$$.next(this.params);
	}

	public closeExternal(): void {
		this.externalComparison.set(null);
	}

	/**
	 * Opens the album this title collides with, where the admin can see the
	 * two side by side and decide which one the catalog keeps.
	 */
	public openDuplicate(): void {
		const duplicate = this.duplicate();

		if (!duplicate) {
			return;
		}

		this.router.navigate(['..', duplicate.uid], {
			queryParamsHandling: 'preserve',
			relativeTo: this.activatedRoute,
		});
	}

	/** Looks the album up online by the title and artist in the form. */
	public async loadExternal(): Promise<void> {
		const value = this.params.formGroup.value;
		const name = (value['name'] as string | null)?.trim();
		const artistName = (
			value['artist'] as ArtistEntity | null
		)?.name?.trim();
		if (!name || !artistName || this.externalLoading()) {
			return;
		}
		this.externalLoading.set(true);
		this.externalError.set(null);
		try {
			const profile = await firstValueFrom(
				this.albumStateService.fetchExternalProfile$(artistName, name)
			);
			if (profile) {
				this.externalComparison.set(this.compare(profile));
			} else {
				this.externalError.set(
					`No album found for "${artistName} – ${name}".`
				);
			}
		} catch (error) {
			console.error(error);
			this.externalError.set('Loading album data failed.');
		} finally {
			this.externalLoading.set(false);
		}
	}

	/**
	 * Looks the album up on Spotify by the title and artist in the form and
	 * fills the Spotify link field when the match is beyond doubt. Nothing is
	 * saved: like the loaded external data, it is the admin who saves. A link
	 * that is already in the field is never replaced.
	 */
	public async findOnSpotify(): Promise<void> {
		const value = this.params.formGroup.value;
		const name = (value['name'] as string | null)?.trim();
		const artistName = (
			value['artist'] as ArtistEntity | null
		)?.name?.trim();
		const control = this.params.formGroup.controls['spotify'];

		if (!name || !artistName || !control || this.spotifyLoading()) {
			return;
		}

		this.spotifyMessage.set(null);

		if (String(control.value ?? '').trim()) {
			this.spotifyMessage.set('ui.albumForm.spotify-already-filled');

			return;
		}

		this.spotifyLoading.set(true);

		try {
			const answer = await firstValueFrom(
				this.albumStateService.matchSpotify$({
					artist: artistName,
					name,
					year: this.spotifyYear(),
					albumUid: this.album?.uid ?? null,
				})
			);

			if (answer.status === 'matched' && answer.spotifyAlbumId) {
				this.fillSpotifyLink(answer.spotifyAlbumId);
				this.showSpotifySongs(
					answer.spotifyAlbumId,
					this.album?.uid ? answer.songs : null
				);
			} else if (
				answer.status === 'unsure' &&
				answer.candidates.length > 0
			) {
				this.spotifyCandidates.set(answer.candidates);
			} else {
				this.spotifyMessage.set('ui.albumForm.spotify-not-found');
			}
		} catch (error) {
			this.spotifyFailed(error);
		} finally {
			this.spotifyLoading.set(false);
		}
	}

	/**
	 * Takes one of the offered near matches into the Spotify link field and,
	 * for a saved album, asks for the song comparison of that album.
	 */
	public async chooseSpotifyCandidate(id: string): Promise<void> {
		const candidate = this.spotifyCandidates().find(
			(suggestion) => suggestion.id === id
		);

		if (!candidate) {
			return;
		}

		this.fillSpotifyLink(candidate.id);
		this.spotifyCandidates.set([]);

		const albumUid = this.album?.uid;
		const value = this.params.formGroup.value;
		const artistName = (value['artist'] as ArtistEntity | null)?.name;
		const name = value['name'] as string | null;

		if (!albumUid || !artistName || !name) {
			return;
		}

		this.spotifyLoading.set(true);

		try {
			const answer = await firstValueFrom(
				this.albumStateService.matchSpotify$({
					artist: artistName.trim(),
					name: name.trim(),
					year: this.spotifyYear(),
					albumUid,
					spotifyAlbumId: candidate.id,
				})
			);

			this.showSpotifySongs(candidate.id, answer.songs);
		} catch (error) {
			this.spotifyFailed(error);
		} finally {
			this.spotifyLoading.set(false);
		}
	}

	public toggleSpotifySong(trackUid: string): void {
		const song = this.spotifySongs().find(
			(pair) => pair.trackUid === trackUid
		);

		if (!song?.selectable) {
			return;
		}

		this.spotifyTicked.update((ticked) => {
			const next = new Set(ticked);

			if (!next.delete(trackUid)) next.add(trackUid);

			return next;
		});
	}

	/** Saves the ticked pairs onto the song documents; nothing else is written. */
	public async confirmSpotifySongs(): Promise<void> {
		const albumUid = this.album?.uid;
		const spotifyAlbumId = this.spotifyAlbumId;
		const ticked = this.spotifyTicked();
		const pairs = this.spotifySongs()
			.filter((song) => song.selectable && ticked.has(song.trackUid))
			.map((song) => ({
				trackUid: song.trackUid,
				spotifyTrackId: song.spotifyTrack?.id ?? '',
			}))
			.filter((pair) => pair.spotifyTrackId);

		if (!albumUid || !spotifyAlbumId || pairs.length === 0) {
			this.closeSpotifySongs();

			return;
		}

		this.spotifyLoading.set(true);

		try {
			await firstValueFrom(
				this.albumStateService.applySpotifyTrackIds$({
					albumUid,
					spotifyAlbumId,
					pairs,
				})
			);
			this.closeSpotifySongs();
			this.spotifyMessage.set('ui.albumForm.spotify-songs-saved');
		} catch (error) {
			this.spotifyFailed(error);
		} finally {
			this.spotifyLoading.set(false);
		}
	}

	public closeSpotifySongs(): void {
		this.spotifySongs.set([]);
		this.spotifyTicked.set(new Set());
	}

	/** Opens the dialog for the user's own Spotify keys. */
	public openSpotifyCredentials(): void {
		this.spotifyCredentialsOpen.set(true);
	}

	public closeSpotifyCredentials(): void {
		this.spotifyCredentialsOpen.set(false);
	}

	/**
	 * Saves the user's own Spotify keys in this browser, and runs the search
	 * again that was waiting for them. Empty fields change nothing.
	 */
	public async saveSpotifyCredentials(
		credentials: SpotifyCredentials
	): Promise<void> {
		if (!this.spotifyCredentialsStore.save(credentials)) {
			return;
		}

		this.spotifyCredentialsOpen.set(false);
		this.spotifyMessage.set(null);
		await this.findOnSpotify();
	}

	/** What a failed Spotify call tells the user; missing or refused keys ask for new ones. */
	private spotifyFailed(error: unknown): void {
		if (error instanceof SpotifyCredentialsMissingError) {
			this.spotifyMessage.set('ui.albumForm.spotify-credentials-missing');
			this.spotifyCredentialsOpen.set(true);

			return;
		}

		console.error(error);

		switch ((error as { code?: string })?.code) {
			case 'functions/failed-precondition':
				this.spotifyMessage.set(
					'ui.albumForm.spotify-credentials-rejected'
				);
				this.spotifyCredentialsOpen.set(true);
				break;
			case 'functions/resource-exhausted':
				this.spotifyMessage.set('ui.albumForm.spotify-rate-limited');
				break;
			default:
				this.spotifyMessage.set('ui.albumForm.spotify-error');
		}
	}

	private spotifyYear(): number | null {
		const year = this.params.formGroup.value['year'];

		return typeof year === 'number' ? year : null;
	}

	/** Opens the comparison with every selectable song ticked. */
	private showSpotifySongs(
		spotifyAlbumId: string,
		songs: SpotifySongPair[] | null
	): void {
		this.spotifyAlbumId = spotifyAlbumId;
		this.spotifySongs.set(songs ?? []);
		this.spotifyTicked.set(
			new Set(
				(songs ?? [])
					.filter((song) => song.selectable)
					.map((song) => song.trackUid)
			)
		);
	}

	/** Closes the list of near matches; the field stays as it was. */
	public closeSpotifyCandidates(): void {
		this.spotifyCandidates.set([]);
	}

	private fillSpotifyLink(spotifyAlbumId: string): void {
		this.params.formGroup.controls['spotify'].setValue(
			`https://open.spotify.com/album/${spotifyAlbumId}`
		);
		this.params.formGroup.markAsDirty();
		this.params$$.next(this.params);
	}

	public toggleExternalRow(field: AlbumExternalField): void {
		this.externalComparison.update(
			(comparison) =>
				comparison && {
					...comparison,
					rows: comparison.rows.map((row) =>
						row.field === field
							? { ...row, selected: !row.selected }
							: row
					),
				}
		);
	}

	public cancel(): void {
		this.returnNavigation.leave(['../../list'], this.activatedRoute);
	}

	public init$(): Observable<AlbumFormParams> {
		return this.activatedRoute.params.pipe(
			switchMap((data) =>
				combineLatest([
					this.albumStateService.selectEntityById$(data['albumId']),
					this.artistStateService.selectSearchResult$(),
					this.documentStateService.selectSearchResult$(),
					// Starts empty, so a taxonomy that cannot be read leaves
					// the form usable instead of blank.
					this.genreEffect.taxonomy$,
				])
			),
			switchMap(([album, artists, documents, taxonomy]) => {
				this.album = album;
				this.taxonomy = taxonomy;
				// A withdrawn document is not offered as a cover any more.
				this.params = this.createAlbumParams(
					album,
					artists,
					liveDocuments(documents)
				);
				this.recheckName();

				this.params$$.next(this.params);

				return this.params$$;
			})
		);
	}

	public searchArtist(term: string): void {
		const searchParams: SearchParams =
			this.albumUtilService.createSearchParams(
				EntityTypeEnum.Artist,
				term
			);

		this.artistStateService.dispatchSearch(searchParams);
	}

	public searchDocument(term: string): void {
		const searchParams: SearchParams =
			this.albumUtilService.createSearchParams(
				EntityTypeEnum.Document,
				term
			);

		this.documentStateService.dispatchSearch(searchParams);
	}

	public submit(): void {
		if (this.album) {
			this.updateAlbum();
		} else {
			this.addAlbum();
		}

		this.returnNavigation.leave(['../../list'], this.activatedRoute);
	}

	private addAlbum(): void {
		const album: AlbumEntityAdd = this.componentUtil.createEntity(
			this.params.formGroup
		);

		this.albumStateService.dispatchAddEntityAction(album);
	}

	/**
	 * The fields the source knows, preselecting those the form lacks.
	 * Fields with the same value are left out.
	 */
	private compare(profile: AlbumExternalProfile): AlbumExternalComparison {
		const rows = EXTERNAL_FIELDS.map(({ field, labelKey }) => {
			const current = formatValue(this.params.formGroup.value[field]);
			const loaded = formatValue(profile[field]);

			return {
				current,
				field,
				labelKey,
				loaded,
				selected: !current && !!loaded,
				value: profile[field],
			};
		}).filter((row) => row.loaded && row.loaded !== row.current);

		return {
			fillerSourceUrl: profile.fillerSourceUrl,
			rows,
			sourceUrl: profile.sourceUrl,
		};
	}

	private createAlbumParams(
		album: AlbumEntity | undefined,
		artists: ArtistEntity[],
		documents: DocumentEntity[]
	): AlbumFormParams {
		const formGroup = this.albumUtilService.createFormGroup(album);

		formGroup.controls['name'].addValidators(
			uniqueCatalogName(
				() => this.takenAlbumNames(),
				() => this.album?.name ?? null
			)
		);
		// The title clashes within one artist, so changing the artist has to
		// ask the question again.
		formGroup.controls['artist'].valueChanges
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe((artist) => {
				this.recheckName();
				this.inheritGenre(formGroup, artist);
			});
		formGroup.controls['name'].valueChanges
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => this.recheckName());
		formGroup.controls['genre'].valueChanges
			.pipe(takeUntilDestroyed(this.destroyRef))
			.subscribe(() => this.genreChanged());

		const albumFormParams: AlbumFormParams = {
			artists,
			documents,
			formatList: FormatList,
			formGroup,
			genres: activeGenres(this.taxonomy),
			styleList: this.styleList(formGroup),
			isImagesTabActive: !!album,
		};

		return albumFormParams;
	}

	/**
	 * A record is filed under its band's genre unless an admin says otherwise,
	 * so picking the artist fills an empty genre in. A genre already chosen is
	 * left alone — that is the "otherwise".
	 */
	private inheritGenre(formGroup: FormGroup, artist: unknown): void {
		const genre = (artist as ArtistEntity | null)?.genre;

		if (genre && !formGroup.value['genre']) {
			formGroup.controls['genre'].setValue(genre);
		}
	}

	/**
	 * The styles the form offers: the chosen genre's, and whatever the album
	 * already carries — a style saved before the taxonomy knew it would
	 * otherwise vanish from the list and be dropped by the next save.
	 *
	 * The controls are asked rather than the group: a control emits its change
	 * before the group recomputes `value`, so a list built off the group would
	 * answer for the genre before the one just picked.
	 */
	private styleList(formGroup: FormGroup): StyleName[] {
		return styleOptions(
			this.taxonomy,
			formGroup.controls['genre'].value,
			formGroup.controls['styles'].value ?? []
		);
	}

	/**
	 * A genre picked by hand narrows the styles to that genre's, and lets go
	 * of those belonging to the genre before it: a style is a style *of* a
	 * genre, and keeping it would file the record under two.
	 */
	private genreChanged(): void {
		const formGroup = this.params.formGroup;
		const allowed = new Set(
			stylesOfGenre(this.taxonomy, formGroup.controls['genre'].value).map(
				(style) => style.toLowerCase()
			)
		);
		const selected: StyleName[] = formGroup.controls['styles'].value ?? [];
		const kept = selected.filter((style) =>
			allowed.has(style.toLowerCase())
		);

		if (kept.length !== selected.length) {
			formGroup.controls['styles'].setValue(kept);
		}

		this.params = {
			...this.params,
			styleList: this.styleList(formGroup),
		};
		this.params$$.next(this.params);
	}

	private updateAlbum(): void {
		const album: AlbumEntityUpdate = this.componentUtil.updateEntity(
			this.params.formGroup
		);

		this.albumStateService.dispatchUpdateEntityAction(album);
	}
}
