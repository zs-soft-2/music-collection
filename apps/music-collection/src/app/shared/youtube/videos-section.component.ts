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
	template: `
		<ul class="videos">
			@for (id of ids(); track id; let i = $index) {
				<li>
					@if (youtube.embedAllowed()) {
						<button
							type="button"
							class="video"
							[attr.data-video]="id"
							[attr.aria-label]="
								'ui.videosSection.play'
									| transloco: { label: label() }
							"
							(click)="play(i)"
						>
							<img [src]="thumbnail(id)" alt="" loading="lazy" />
							<i class="pi pi-play" aria-hidden="true"></i>
						</button>
					} @else {
						<a
							class="video"
							[attr.data-video]="id"
							[href]="'https://www.youtube.com/watch?v=' + id"
							target="_blank"
							rel="noopener"
							[attr.aria-label]="
								'ui.videosSection.open'
									| transloco: { label: label() }
							"
						>
							<img [src]="thumbnail(id)" alt="" loading="lazy" />
							<i class="pi pi-youtube" aria-hidden="true"></i>
						</a>
					}
				</li>
			}
		</ul>
	`,
	styles: `
		/*
		 * One row that scrolls sideways, however many videos there are: a
		 * band with forty clips does not push the rest of the page down.
		 * On a phone a card and a half shows, so the row says it goes on.
		 */
		.videos {
			display: grid;
			grid-auto-flow: column;
			grid-auto-columns: 14rem;
			gap: 1rem;
			margin: 0;
			padding: 0 0 0.5rem;
			list-style: none;
			overflow-x: auto;
			overscroll-behavior-x: contain;
			scroll-snap-type: x proximity;

			> li {
				scroll-snap-align: start;
			}
		}

		@media (max-width: 719px) {
			.videos {
				grid-auto-columns: 62%;
				gap: 0.75rem;
			}
		}

		.video {
			position: relative;
			display: block;
			width: 100%;
			padding: 0;
			border: 0;
			border-radius: var(--mc-radius-md);
			overflow: hidden;
			background: #000;
			cursor: pointer;
			aspect-ratio: 16 / 9;
		}

		.video img {
			width: 100%;
			height: 100%;
			object-fit: cover;
			display: block;
		}

		.video i {
			position: absolute;
			inset: 50% auto auto 50%;
			translate: -50% -50%;
			padding: 0.75rem;
			border-radius: 50%;
			background: var(--mc-youtube);
			color: var(--mc-on-youtube);
			font-size: 1.25rem;
		}

		.video:focus-visible {
			outline: 2px solid var(--mc-focus, currentColor);
			outline-offset: 2px;
		}
	`,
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
