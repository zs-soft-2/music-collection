import {
	ChangeDetectionStrategy,
	Component,
	DOCUMENT,
	DestroyRef,
	ElementRef,
	computed,
	effect,
	inject,
	signal,
	untracked,
	viewChild,
} from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { I18N_IMPORTS } from '@music-collection/core/i18n';

import { ExternalPlayerConsentService } from '../../data/external-player';
import { PlayerStore } from '../player/player.store';
import { youtubeEmbedUrl } from './youtube-embed';
import { YoutubePlaybackStore } from './youtube-playback.store';

interface Box {
	top: number;
	left: number;
	width: number;
	height: number;
}

/**
 * The one YouTube player of the app. Sits over the album page's slot while
 * that page is open, and floats in the corner on other pages so playback
 * goes on. Moving an iframe in the DOM reloads it, so it is never moved:
 * only positioned.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-youtube-dock',
	imports: [...I18N_IMPORTS, RouterLink],
	template: `
		@if (visible()) {
			<div
				class="dock"
				[class.floating]="!placed()"
				[class.staged]="staged()"
				[style.top.px]="placed() ? box()?.top : null"
				[style.left.px]="placed() ? box()?.left : null"
				[style.width.px]="placed() ? box()?.width : null"
				[style.height.px]="placed() ? box()?.height : null"
			>
				@if (!placed()) {
					<div class="bar">
						@if (youtube.album(); as album) {
							<a
								class="title"
								[routerLink]="['/album', album.uid]"
								[attr.aria-label]="
									'ui.youtubeDock.open-album'
										| transloco: { title: album.title }
								"
							>
								{{ youtube.nowPlayingTitle() ?? album.title }}
							</a>
						}
						<button
							type="button"
							class="close"
							[attr.aria-label]="
								'ui.youtubeDock.close-youtube-player'
									| transloco
							"
							(click)="close()"
						>
							<i class="pi pi-times" aria-hidden="true"></i>
						</button>
					</div>
				}
				<!-- A new frame per item: the player API binds to one frame. -->
				@for (src of srcs(); track src.key) {
					<div class="frame">
						<iframe
							#frame
							[src]="src.url"
							[title]="
								'ui.youtubeDock.player-title'
									| transloco
										: {
												title:
													youtube.album()?.title ??
													'',
										  }
							"
							referrerpolicy="strict-origin-when-cross-origin"
							allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
							allowfullscreen
						></iframe>
					</div>
				}
			</div>
		}
	`,
	styles: `
		.dock {
			position: absolute;
			z-index: 20;
			display: flex;
			flex-direction: column;
			overflow: hidden;
			border-radius: var(--mc-radius-md);
			background: #000;
		}

		.dock.floating {
			position: fixed;
			right: 1rem;
			bottom: calc(
				1rem + var(--mc-tab-bar-height) +
					env(safe-area-inset-bottom, 0px)
			);
			z-index: 1000;
			width: min(22rem, calc(100vw - 2rem));
			border: 1px solid var(--mc-border);
			box-shadow: 0 0.75rem 2rem rgb(0 0 0 / 45%);
		}

		/* Telefonon kép a képben: a teljes szélességű ablak a képernyő
		   harmadát eltakarta a lap fölött. */
		@media (max-width: 720px) {
			.dock.floating {
				right: 0.75rem;
				width: min(15rem, calc(100vw - 1.5rem));
			}
		}

		/* Over the full-screen player's place for the video. */
		.dock.staged {
			position: fixed;
			z-index: 1000;
		}

		.bar {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			padding: 0.35rem 0.35rem 0.35rem 0.75rem;
			background: var(--mc-card-bg);
		}

		.title {
			flex: 1;
			min-width: 0;
			overflow: hidden;
			color: var(--mc-text);
			font-size: 0.85rem;
			font-weight: 600;
			text-decoration: none;
			text-overflow: ellipsis;
			white-space: nowrap;
		}

		.close {
			display: inline-grid;
			place-items: center;
			width: var(--mc-circle-xs);
			height: var(--mc-circle-xs);
			color: var(--mc-text);
			background: transparent;
			border: 0;
			border-radius: 50%;
			cursor: pointer;
		}

		.title:focus-visible,
		.close:focus-visible {
			outline: 2px solid #ff0033;
			outline-offset: 2px;
		}

		.frame {
			position: relative;
			flex: 1;
			width: 100%;
			aspect-ratio: 16 / 9;
		}

		iframe {
			position: absolute;
			inset: 0;
			width: 100%;
			height: 100%;
			border: 0;
		}
	`,
})
export class YoutubeDockComponent {
	private readonly sanitizer = inject(DomSanitizer);
	private readonly document = inject(DOCUMENT);
	protected readonly youtube = inject(YoutubePlaybackStore);
	private readonly player = inject(PlayerStore);

	/**
	 * Over the page's slot; floating (above it) while the full-screen player
	 * is open, so the video stays in sight.
	 */
	protected readonly docked = computed(
		() => this.youtube.inSlot() && !this.player.stageOpen()
	);

	/**
	 * Over the full-screen player's place for a video: the stage offers one
	 * while a video plays, so the video stands where the music's backdrop
	 * would, instead of in the corner above it.
	 */
	protected readonly staged = computed(
		() => this.player.stageOpen() && !!this.youtube.stageSlot()
	);

	/** Covers a place (the album page's or the stage's), not floating. */
	protected readonly placed = computed(() => this.staged() || this.docked());

	private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');
	/** Page position of the slot the player covers. */
	protected readonly box = signal<Box | null>(null);

	private readonly consent = inject(ExternalPlayerConsentService);

	/**
	 * In the album page's slot, or floating once the listener asked for
	 * something to play (`autoplay`) or something has played — and never
	 * without the collector's leave. Asked-for counts too: off the album page
	 * the frame has to be there for anything to start, so waiting for
	 * `started` alone would never show it (a card's YouTube button, a video of
	 * the artist page). An album page merely opened (`open`) sets no
	 * `autoplay` and stays hidden elsewhere. The shell already keeps this
	 * component off the page without leave; the condition is here as well
	 * because it is the frame below that fetches from YouTube, and that must
	 * not depend on who remembered to check.
	 */
	protected readonly visible = computed(
		() =>
			this.consent.allowed() &&
			!!this.youtube.selection() &&
			(this.placed()
				? !!this.box()
				: this.youtube.started() || this.youtube.autoplay())
	);

	/** The player URL of the selected item, as a one-element list. */
	protected readonly srcs = computed<{ key: string; url: SafeResourceUrl }[]>(
		() => {
			const item = this.youtube.selection();
			// YouTube Music items load from www.youtube.com, where a signed-in
			// subscriber hears them without ads; public videos stay on the
			// privacy-enhanced host, which holds off YouTube's storage until
			// something is played. Neither removes the storage — the consent
			// above is what answers for that.
			const url = item
				? youtubeEmbedUrl(item, {
						origin: this.document.location.origin,
						autoplay: this.youtube.autoplay(),
						startIndex: this.youtube.startIndex(),
					})
				: null;

			// Only validated ids reach the trusted URL: youtubeEmbedUrl gives
			// none for an id that fails the check.
			return url
				? [
						{
							key: url,
							url: this.sanitizer.bypassSecurityTrustResourceUrl(
								url
							),
						},
					]
				: [];
		}
	);

	public constructor() {
		// Every new frame gets a controlling player.
		effect(() => {
			const frame = this.frame()?.nativeElement;
			if (frame) {
				untracked(() => this.youtube.attach(frame));
			}
		});

		this.followSlot();
	}

	/** Keeps the player over the slot while the page around it changes. */
	private followSlot(): void {
		const view = this.document.defaultView;
		/** The place the player covers: the stage's first, then the page's. */
		const target = computed(() =>
			this.staged()
				? this.youtube.stageSlot()
				: (this.youtube.slot()?.element ?? null)
		);
		const measure = () => {
			const element = target();
			if (!element || !view) {
				this.box.set(null);
				return;
			}
			const rect = element.getBoundingClientRect();
			// The stage is fixed to the screen, and so is the player over it;
			// the album page's slot scrolls with the page.
			const staged = untracked(this.staged);
			this.box.set({
				top: rect.top + (staged ? 0 : view.scrollY),
				left: rect.left + (staged ? 0 : view.scrollX),
				width: rect.width,
				height: rect.height,
			});
		};

		const observer =
			typeof ResizeObserver === 'undefined'
				? null
				: new ResizeObserver(() => measure());
		effect((onCleanup) => {
			const element = target();
			untracked(measure);
			if (element && observer) {
				observer.observe(element);
				// Content above the slot (e.g. a loading tracklist) moves it.
				observer.observe(this.document.body);
				onCleanup(() => observer.disconnect());
			}
		});

		view?.addEventListener('resize', measure);
		inject(DestroyRef).onDestroy(() => {
			view?.removeEventListener('resize', measure);
			observer?.disconnect();
		});
	}

	/**
	 * Closes the player from the dock. Goes through the main player so the
	 * session and the full-screen stage close with it, not just the YouTube
	 * frame — a bare `youtube.close()` leaves the stage stranded on "nothing
	 * to play" off an album page.
	 */
	protected close(): void {
		this.player.closeYoutube();
	}
}
