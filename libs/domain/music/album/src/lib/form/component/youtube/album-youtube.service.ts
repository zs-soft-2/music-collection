import { firstValueFrom } from 'rxjs';

import { Injectable, inject, signal } from '@angular/core';
import { AbstractControl } from '@angular/forms';
import {
	AlbumPermissionsService,
	AlbumStateService,
	ArtistEntity,
	AuthorizationService,
	RoleNames,
	YoutubeAlbumSource,
	YoutubeAlbumSuggestion,
	YoutubeSongPair,
	YoutubeVideoResult,
	formatYoutubeVideoList,
	parseYoutubePlaylistId,
	parseYoutubeVideoIdList,
} from '@music-collection/api';

import { AlbumFormService } from '../album-form.service';

/** What the last YouTube action has to say: a translation key and its values. */
export interface AlbumYoutubeMessage {
	key: string;
	params?: Record<string, number>;
	/** Shown green: a success, not a problem. */
	success?: boolean;
}

/** One row of the video picker: a found video and whether the list holds it. */
export interface AlbumYoutubeVideoRow extends YoutubeVideoResult {
	alreadyIn: boolean;
}

const youtubeMusicLink = (playlistId: string): string =>
	`https://music.youtube.com/playlist?list=${playlistId}`;

/** What the album is looked up by on YouTube. */
interface AlbumSearchTerms {
	artist: string;
	name: string;
	year: number | null;
}

/** The YouTube Music album list (`OLAK5uy_…`) in a field value, or null. */
function albumPlaylistId(value: unknown): string | null {
	const id = parseYoutubePlaylistId(String(value ?? ''));

	return id?.startsWith('OLAK5uy_') ? id : null;
}

/** The translation key of a failed YouTube call. */
function failureKey(error: unknown): string {
	return (error as { code?: string })?.code === 'functions/resource-exhausted'
		? 'ui.albumForm.youtube-quota'
		: 'ui.albumForm.youtube-error';
}

/**
 * The YouTube search of the album form (#138): the YouTube Music link, the
 * song pairing of a saved album, and the album's public videos.
 *
 * Since #146 (ADR-007) the search finds the album's tracks in the artist's
 * Topic channel: such a match opens the song pairing of a saved album, and
 * the album's list, which the server reads from YouTube Music's own search,
 * goes into an empty YouTube Music field.
 *
 * Form-scoped (provided by `AlbumFormComponent`), beside `AlbumFormService`:
 * it reads the form and the saved album from there and calls the album store
 * (`AlbumStateService`). Nothing is saved but the confirmed song pairing; the
 * link and the videos only go into the form, and the admin saves it.
 */
@Injectable()
export class AlbumYoutubeService {
	private albumStateService = inject(AlbumStateService);
	private authorizationService = inject(AuthorizationService);
	private form = inject(AlbumFormService);

	/**
	 * Whether this user may use the YouTube buttons: an admin, or whoever may
	 * edit albums. A plain function, not the `ngxPermissions` directive, which
	 * never renders an `@if` inside it under zoneless change detection.
	 */
	public readonly canSearchYoutube = (): boolean =>
		this.authorizationService.hasRole(RoleNames.ADMIN) ||
		this.authorizationService.hasPermission(
			AlbumPermissionsService.updateAlbumEntity
		);

	/** Whether an album search or a song save is running; a second press waits. */
	public readonly loading = signal(false);
	public readonly message = signal<AlbumYoutubeMessage | null>(null);
	/** The near matches offered; empty when no list is open. */
	public readonly candidates = signal<YoutubeAlbumSuggestion[]>([]);
	/** The song comparison of a saved album; empty when no list is open. */
	public readonly songs = signal<YoutubeSongPair[]>([]);
	/** The songs ticked for saving: only selectable ones can be in it. */
	public readonly ticked = signal<ReadonlySet<string>>(new Set());
	/** Where the songs of the open comparison come from. */
	private songSource: YoutubeAlbumSource | null = null;

	/** Whether a video search is running; a second press waits for it. */
	public readonly videoLoading = signal(false);
	/** The translation key of what the last video search has to say. */
	public readonly videoMessage = signal<string | null>(null);
	public readonly videoPickerOpen = signal(false);
	public readonly videoQuery = signal('');
	public readonly videoRows = signal<AlbumYoutubeVideoRow[]>([]);

	/**
	 * Looks the album up on YouTube Music by the title and artist in the form
	 * and fills the YouTube Music field when the match is beyond doubt. A link
	 * already in the field is never replaced; nothing is saved.
	 */
	public async findOnYoutubeMusic(): Promise<void> {
		const search = this.searchTerms();
		const control = this.control('youtubeMusic');

		if (!search || !control || this.loading()) {
			return;
		}

		this.message.set(null);

		if (String(control.value ?? '').trim()) {
			const filled = albumPlaylistId(control.value);
			const albumUid = this.form.savedAlbumUid();

			if (filled && albumUid) {
				// The field already holds the album's YouTube Music list: no new
				// search, the field stays, only the songs are paired with it.
				await this.pairSongsWith(
					{ kind: 'playlist', playlistId: filled },
					albumUid,
					search
				);
			} else {
				this.message.set({
					key: 'ui.albumForm.youtube-music-already-filled',
				});
			}

			return;
		}

		this.clearSongs();
		this.loading.set(true);

		try {
			const albumUid = this.form.savedAlbumUid();
			const answer = await firstValueFrom(
				this.albumStateService.matchYoutube$({ ...search, albumUid })
			);

			// The admin may have typed a link while the search ran, or the form
			// may have been rebuilt meanwhile: look the field up again, and
			// never replace a filled one, whatever the answer.
			const current = this.control('youtubeMusic');

			if (!current) {
				return;
			}

			if (String(current.value ?? '').trim()) {
				this.message.set({
					key: 'ui.albumForm.youtube-music-already-filled',
				});
			} else if (
				answer.status === 'matched' &&
				answer.source?.kind === 'topic'
			) {
				this.fillTopicPlaylist(answer.playlistId);
				this.showTopicMatch(answer.source, answer.songs, albumUid);
			} else if (answer.status === 'matched' && answer.playlistId) {
				const source: YoutubeAlbumSource = {
					kind: 'playlist',
					playlistId: answer.playlistId,
				};

				this.fillPlaylist(answer.playlistId);
				this.showSongs(
					source,
					albumUid ? answer.songs : null,
					!!albumUid
				);
			} else if (answer.status === 'unsure' && answer.candidates.length) {
				this.candidates.set(answer.candidates.slice(0, 5));
			} else {
				this.message.set({
					key: 'ui.albumForm.youtube-music-not-found',
				});
			}
		} catch (error) {
			console.error(error);
			this.message.set({ key: failureKey(error) });
		} finally {
			this.loading.set(false);
		}
	}

	/** The identity of a candidate: its channel and album line, or its list. */
	public candidateKey(candidate: YoutubeAlbumSuggestion): string {
		return candidate.source.kind === 'topic'
			? `${candidate.source.channelId}|${candidate.source.album}`
			: candidate.source.playlistId;
	}

	/**
	 * Takes one of the offered near matches. A list goes into the field; a
	 * Topic album leaves the field as it is. For a saved album the song
	 * comparison of the chosen one is asked for.
	 */
	public async chooseYoutubeCandidate(
		chosen: YoutubeAlbumSuggestion
	): Promise<void> {
		const key = this.candidateKey(chosen);
		const candidate = this.candidates().find(
			(suggestion) => this.candidateKey(suggestion) === key
		);

		if (!candidate) {
			return;
		}

		if (candidate.source.kind === 'playlist') {
			this.fillPlaylist(candidate.source.playlistId);
		}
		this.candidates.set([]);
		this.clearSongs();

		const albumUid = this.form.savedAlbumUid();
		const search = this.searchTerms();

		if (!albumUid && candidate.source.kind === 'topic') {
			this.message.set({ key: 'ui.albumForm.youtube-music-save-first' });

			return;
		}

		if (!albumUid || !search || this.loading()) {
			return;
		}

		await this.pairSongsWith(candidate.source, albumUid, search);
	}

	/** Asks for the song comparison of a known source and opens it. */
	private async pairSongsWith(
		source: YoutubeAlbumSource,
		albumUid: string,
		search: AlbumSearchTerms
	): Promise<void> {
		this.clearSongs();
		this.loading.set(true);

		try {
			const answer = await firstValueFrom(
				this.albumStateService.matchYoutube$({
					...search,
					albumUid,
					// A list keeps the older request field, so either server reads it.
					...(source.kind === 'playlist'
						? { playlistId: source.playlistId }
						: { source }),
				})
			);

			if (source.kind === 'topic') {
				this.fillTopicPlaylist(answer.playlistId);
				this.showTopicMatch(source, answer.songs, albumUid);
			} else {
				this.showSongs(source, answer.songs, true);
			}
		} catch (error) {
			console.error(error);
			this.message.set({ key: failureKey(error) });
		} finally {
			this.loading.set(false);
		}
	}

	/** Closes the list of near matches; the field stays as it was. */
	public closeYoutubeCandidates(): void {
		this.candidates.set([]);
	}

	public toggleYoutubeSong(trackUid: string): void {
		const song = this.songs().find((pair) => pair.trackUid === trackUid);

		if (!song?.selectable) {
			return;
		}

		this.ticked.update((ticked) => {
			const next = new Set(ticked);

			if (!next.delete(trackUid)) next.add(trackUid);

			return next;
		});
	}

	/**
	 * Saves the ticked pairs onto the song documents; nothing else is written.
	 * A failed save keeps the list and its ticks for another try.
	 */
	public async confirmYoutubeSongs(): Promise<void> {
		const albumUid = this.form.savedAlbumUid();
		const source = this.songSource;
		const ticked = this.ticked();
		const pairs = this.songs()
			.filter((song) => song.selectable && ticked.has(song.trackUid))
			.map((song) => ({
				trackUid: song.trackUid,
				youtubeMusicVideoId: song.video?.id ?? '',
			}))
			.filter((pair) => pair.youtubeMusicVideoId);

		if (this.loading()) {
			return;
		}

		if (!albumUid || !source || pairs.length === 0) {
			this.closeYoutubeSongs();

			return;
		}

		this.loading.set(true);

		try {
			const result = await firstValueFrom(
				this.albumStateService.applyYoutubeTrackIds$({
					albumUid,
					...(source.kind === 'playlist'
						? { playlistId: source.playlistId }
						: { source }),
					pairs,
				})
			);

			this.closeYoutubeSongs();
			this.message.set(
				result.skipped > 0
					? {
							key: 'ui.albumForm.youtube-songs-partly',
							params: {
								written: result.written,
								skipped: result.skipped,
							},
						}
					: { key: 'ui.albumForm.youtube-songs-saved', success: true }
			);
		} catch (error) {
			console.error(error);
			this.message.set({ key: 'ui.albumForm.youtube-songs-save-failed' });
		} finally {
			this.loading.set(false);
		}
	}

	public closeYoutubeSongs(): void {
		this.clearSongs();
	}

	/**
	 * Searches public videos of the album and opens the picker. A video the
	 * list already holds is shown, marked, and cannot be chosen again.
	 */
	public async searchYoutubeVideos(): Promise<void> {
		const search = this.searchTerms();

		if (!search || this.videoLoading()) {
			return;
		}

		this.videoMessage.set(null);
		this.videoLoading.set(true);

		try {
			const { videos } = await firstValueFrom(
				this.albumStateService.searchYoutubeVideos$({
					artist: search.artist,
					album: search.name,
				})
			);

			if (!videos.length) {
				this.videoMessage.set('ui.albumForm.youtube-videos-not-found');

				return;
			}

			const listed = new Set(this.listedVideoIds());

			this.videoQuery.set(`${search.artist} ${search.name}`);
			this.videoRows.set(
				videos.map((found) => ({
					...found,
					alreadyIn: listed.has(found.id),
				}))
			);
			this.videoPickerOpen.set(true);
		} catch (error) {
			console.error(error);
			this.videoMessage.set(failureKey(error));
		} finally {
			this.videoLoading.set(false);
		}
	}

	/**
	 * Appends the chosen videos to the video field, one link per line, each
	 * once; what the admin typed stays as it is. Nothing is saved.
	 */
	public addYoutubeVideos(ids: string[]): void {
		const control = this.control('youtubeVideos');

		this.closeVideoPicker();

		if (!control) {
			return;
		}

		const listed = new Set(this.listedVideoIds());
		const added = [...new Set(ids)].filter((id) => !listed.has(id));
		const lines = formatYoutubeVideoList(added);

		if (!lines) {
			return;
		}

		const current = String(control.value ?? '').trimEnd();

		control.setValue(current ? `${current}\n${lines}` : lines);
		this.form.markFormChanged();
	}

	public closeVideoPicker(): void {
		this.videoPickerOpen.set(false);
		this.videoRows.set([]);
	}

	/** The artist and the title in the form; null while one of them is empty. */
	private searchTerms(): AlbumSearchTerms | null {
		const value = this.form.currentFormGroup()?.value;
		const name = (value?.['name'] as string | null)?.trim();
		const artist = (value?.['artist'] as ArtistEntity | null)?.name?.trim();
		const year = value?.['year'];

		return name && artist
			? { artist, name, year: typeof year === 'number' ? year : null }
			: null;
	}

	private control(name: string): AbstractControl | null {
		return this.form.currentFormGroup()?.get(name) ?? null;
	}

	private listedVideoIds(): string[] {
		return parseYoutubeVideoIdList(this.control('youtubeVideos')?.value);
	}

	private fillPlaylist(playlistId: string): void {
		this.control('youtubeMusic')?.setValue(youtubeMusicLink(playlistId));
		this.form.markFormChanged();
	}

	/**
	 * A Topic-album listája, ha a szerver a YouTube Music keresőjéből
	 * megtalálta: üres mezőbe kerül, a kitöltöttet nem cseréli.
	 */
	private fillTopicPlaylist(playlistId: string | null | undefined): void {
		const id = albumPlaylistId(playlistId);

		if (id && !String(this.control('youtubeMusic')?.value ?? '').trim()) {
			this.fillPlaylist(id);
		}
	}

	/**
	 * Opens the comparison with every selectable song ticked. For a saved
	 * album it also says why there is nothing to compare: no own songs, or the
	 * server could not read them (pressing again pairs with the filled list).
	 */
	/**
	 * A sure match in the Topic channel. A saved album opens the comparison;
	 * an unsaved one is asked to be saved first.
	 */
	private showTopicMatch(
		source: YoutubeAlbumSource,
		songs: YoutubeSongPair[] | null,
		albumUid: string | null
	): void {
		if (!albumUid) {
			this.message.set({ key: 'ui.albumForm.youtube-music-save-first' });
		} else if (songs === null) {
			// Nothing was filled, so pressing again searches again.
			this.message.set({ key: 'ui.albumForm.youtube-error' });
		} else {
			this.showSongs(source, songs, true);
		}
	}

	private showSongs(
		source: YoutubeAlbumSource,
		songs: YoutubeSongPair[] | null,
		saved: boolean
	): void {
		if (saved && songs === null) {
			this.message.set({ key: 'ui.albumForm.youtube-songs-retry' });
		} else if (saved && songs?.length === 0) {
			this.message.set({ key: 'ui.albumForm.youtube-songs-none' });
		}

		this.songSource = source;
		this.songs.set(songs ?? []);
		this.ticked.set(
			new Set(
				(songs ?? [])
					.filter((song) => song.selectable)
					.map((song) => song.trackUid)
			)
		);
	}

	/** Forgets the last song comparison, so a later search cannot confirm it. */
	private clearSongs(): void {
		this.songSource = null;
		this.songs.set([]);
		this.ticked.set(new Set());
	}
}
