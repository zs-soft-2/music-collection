import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18N_IMPORTS } from '@music-collection/core/i18n';
import {
	parseSpotifyTrackId,
	parseYoutubeVideoId,
} from '@music-collection/api';

import { YoutubeVideoPickerComponent } from '@music-collection/ui/youtube-video-picker';

import { CoverBackdropComponent } from '../../shared/backdrop';
import {
	PagePlayButtonComponent,
	PlayerPanelComponent,
} from '../../shared/player';
import { TrackPageStore } from './track-page.store';
import { PageBreadcrumbComponent } from '../../shared/page-breadcrumb';
import { CoverFallbackDirective } from '../../shared/image';
import { TrackClipPanelComponent } from './component/track-clip';
import {
	TrackImageBackdropComponent,
	TrackImagesComponent,
} from './component/track-images';

interface TrackForm {
	spotify: string;
	youtube: string;
	writers: string;
	lyrics: string;
	synced: string;
}

/**
 * Track page: the app's player on the track, its credits and
 * lyrics (signed-in users only). Editable with the `updateTrackEntity`
 * permission.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [TrackPageStore],
	selector: 'mc-track-page',
	templateUrl: './track-page.component.html',
	styleUrls: ['./track-page.component.scss'],
	imports: [
		CoverFallbackDirective,
		...I18N_IMPORTS,
		PageBreadcrumbComponent,
		RouterLink,
		CoverBackdropComponent,
		PagePlayButtonComponent,
		PlayerPanelComponent,
		TrackClipPanelComponent,
		TrackImageBackdropComponent,
		TrackImagesComponent,
		YoutubeVideoPickerComponent,
	],
})
export class TrackPageComponent {
	protected readonly store = inject(TrackPageStore);

	protected readonly editing = signal(false);
	protected readonly form = signal<TrackForm>({
		spotify: '',
		youtube: '',
		writers: '',
		lyrics: '',
		synced: '',
	});

	protected readonly spotifyInvalid = computed(() => {
		const value = this.form().spotify.trim();
		return !!value && !parseSpotifyTrackId(value);
	});

	protected readonly youtubeInvalid = computed(() => {
		const value = this.form().youtube.trim();
		return !!value && !parseYoutubeVideoId(value);
	});

	protected startEdit(): void {
		// The picker is filled while the editor reads the form, so pressing
		// draw does not first wait for a round trip to the gateway.
		void this.store.loadImageModels();

		const track = this.store.track();
		this.form.set({
			spotify: this.store.spotifyTrackId()
				? `https://open.spotify.com/track/${this.store.spotifyTrackId()}`
				: '',
			youtube: this.store.youtubeVideoId()
				? `https://www.youtube.com/watch?v=${this.store.youtubeVideoId()}`
				: '',
			writers: (track?.writers ?? []).join(', '),
			lyrics: this.store.lyrics()?.text ?? '',
			synced: this.store.lyrics()?.synced ?? '',
		});
		this.editing.set(true);
	}

	protected setField(field: keyof TrackForm, event: Event): void {
		const value = (event.target as HTMLInputElement | HTMLTextAreaElement)
			.value;
		this.form.update((form) => ({ ...form, [field]: value }));
	}

	/** Searches the song's videos on YouTube for the link being edited. */
	protected searchYoutube(): void {
		void this.store.searchYoutubeVideos(this.form().youtube);
	}

	/** Puts the chosen video into an empty link field; saving stays manual. */
	protected chooseYoutube(ids: string[]): void {
		const link = ids[0]
			? this.store.chooseYoutubeVideo(ids[0], this.form().youtube)
			: null;

		if (link) {
			this.form.update((form) => ({ ...form, youtube: link }));
		}
	}

	/** Fills the lyrics field from LRCLIB; saving stays with the admin. */
	protected async loadLyrics(): Promise<void> {
		const lyrics = await this.store.fetchExternalLyrics();
		if (lyrics) {
			this.form.update((form) => ({
				...form,
				lyrics: lyrics.text,
				synced: lyrics.synced ?? '',
			}));
		}
	}

	protected async save(): Promise<void> {
		if (this.spotifyInvalid() || this.youtubeInvalid()) {
			return;
		}
		const form = this.form();
		const saved = await this.store.save({
			spotifyTrackId: parseSpotifyTrackId(form.spotify),
			youtubeVideoId: parseYoutubeVideoId(form.youtube),
			writers: form.writers
				.split(',')
				.map((writer) => writer.trim())
				.filter(Boolean),
			lyrics: { text: form.lyrics, synced: form.synced },
		});
		if (saved) {
			this.editing.set(false);
		}
	}
}
