import { firstValueFrom } from 'rxjs';

import { Injectable, inject, signal } from '@angular/core';
import {
	ArtistPermissionsService,
	ArtistStateService,
	AuthorizationService,
	RoleNames,
	YoutubeVideoResult,
	formatYoutubeVideoList,
	parseYoutubeVideoIdList,
} from '@music-collection/api';

import { ArtistFormService } from '../artist-form.service';

/** One row of the video picker: a found video and whether the list holds it. */
export interface ArtistYoutubeVideoRow extends YoutubeVideoResult {
	alreadyIn: boolean;
}

/**
 * The YouTube video search of the artist form (#138): searches public videos
 * on the artist's name and appends the chosen ones to the "YouTube videos"
 * field. Nothing is saved; the admin saves the form.
 *
 * Form-scoped (provided by `ArtistFormComponent`), beside `ArtistFormService`,
 * like the album form's `AlbumYoutubeService`.
 */
@Injectable()
export class ArtistYoutubeService {
	private artistStateService = inject(ArtistStateService);
	private authorizationService = inject(AuthorizationService);
	private form = inject(ArtistFormService);

	/**
	 * Whether this user may search: an admin, or whoever may edit artists. A
	 * plain function, not the `ngxPermissions` directive, which never renders
	 * an `@if` inside it under zoneless change detection.
	 */
	public readonly canSearchYoutube = (): boolean =>
		this.authorizationService.hasRole(RoleNames.ADMIN) ||
		this.authorizationService.hasPermission(
			ArtistPermissionsService.updateArtistEntity
		);

	/** Whether a search is running; a second press waits for it. */
	public readonly loading = signal(false);
	/** The translation key of what the last search has to say. */
	public readonly message = signal<string | null>(null);
	public readonly pickerOpen = signal(false);
	public readonly query = signal('');
	public readonly rows = signal<ArtistYoutubeVideoRow[]>([]);

	/** Searches the artist's videos and opens the picker. */
	public async searchYoutubeVideos(): Promise<void> {
		const artist = (
			this.form.currentFormGroup()?.value?.['name'] as string | null
		)?.trim();

		if (!artist || this.loading()) {
			return;
		}

		this.message.set(null);
		this.loading.set(true);

		try {
			const { videos } = await firstValueFrom(
				this.artistStateService.searchYoutubeVideos$({ artist })
			);

			if (!videos.length) {
				this.message.set('ui.artistForm.youtube-not-found');

				return;
			}

			const listed = new Set(this.listedVideoIds());

			this.query.set(artist);
			this.rows.set(
				videos.map((found) => ({ ...found, alreadyIn: listed.has(found.id) }))
			);
			this.pickerOpen.set(true);
		} catch (error) {
			console.error(error);
			this.message.set(
				(error as { code?: string })?.code === 'functions/resource-exhausted'
					? 'ui.artistForm.youtube-quota'
					: 'ui.artistForm.youtube-error'
			);
		} finally {
			this.loading.set(false);
		}
	}

	/**
	 * Appends the chosen videos to the field, one link per line, each once;
	 * what the admin typed stays as it is. Nothing is saved.
	 */
	public addYoutubeVideos(ids: string[]): void {
		const control = this.form.currentFormGroup()?.get('youtubeVideos');

		this.closePicker();

		if (!control) {
			return;
		}

		const listed = new Set(this.listedVideoIds());
		const lines = formatYoutubeVideoList(
			[...new Set(ids)].filter((id) => !listed.has(id))
		);

		if (!lines) {
			return;
		}

		const current = String(control.value ?? '').trimEnd();

		control.setValue(current ? `${current}\n${lines}` : lines);
		this.form.markFormChanged();
	}

	public closePicker(): void {
		this.pickerOpen.set(false);
		this.rows.set([]);
	}

	private listedVideoIds(): string[] {
		return parseYoutubeVideoIdList(
			this.form.currentFormGroup()?.get('youtubeVideos')?.value
		);
	}
}
