import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	input,
} from '@angular/core';
import { isYoutubeVideoId } from '@music-collection/api';
import { I18N_IMPORTS } from '@music-collection/core/i18n';

import { PlayerStore } from '../player/player.store';

import { YoutubePlaybackStore } from './youtube-playback.store';

/**
 * The videos of a page as thumbnails (REQ-YT-013), shared by the artist,
 * album and track pages; the page puts the heading around it and leaves it
 * out when there is no video. A click plays the video in the app's YouTube
 * player, on the page. Without the collector's leave for the outside
 * players a thumbnail only links to the video on YouTube.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-videos-section',
	imports: [...I18N_IMPORTS],
	templateUrl: './videos-section.component.html',
	styleUrl: './videos-section.component.scss',
})
export class VideosSectionComponent {
	protected readonly youtube = inject(YoutubePlaybackStore);
	private readonly player = inject(PlayerStore);

	/** Video ids, already ordered and without repeats. */
	public readonly videoIds = input.required<readonly string[]>();
	/** Whose videos they are, for the labels. */
	public readonly label = input('');

	protected readonly ids = computed(() =>
		this.videoIds().filter(isYoutubeVideoId)
	);

	protected thumbnail(id: string): string {
		return `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
	}

	protected play(index: number): void {
		this.player.playVideos(this.ids(), index, this.label());
	}
}
