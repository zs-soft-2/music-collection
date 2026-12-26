import { DOCUMENT } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	effect,
	ElementRef,
	inject,
	viewChild,
} from '@angular/core';
import { I18N_IMPORTS } from '@music-collection/core/i18n';

import {
	MEASUREMENT_OFFERED,
	MeasurementConsentService,
} from '../../data/analytics';
import { ExternalPlayerConsentService } from '../../data/external-player';

/**
 * Where the bar says how tall it is, for whatever floats in the same corner
 * (the walkthrough launcher) to stand above it. Unset while nothing is asked.
 */
const CONSENT_HEIGHT_PROPERTY = '--mc-consent-height';

/**
 * The questions the app has to ask before it does something on someone else's
 * behalf, and nothing else. Each one is asked once, carries both answers with
 * neither hidden behind the other, and goes away when answered; the profile's
 * privacy card is where they are taken back.
 *
 * Both questions can be outstanding at the same time — a collector who has
 * just signed in — so the bar stacks them rather than queueing them behind
 * each other.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-consent-bar',
	imports: [...I18N_IMPORTS],
	template: `
		@if (askingMeasurement() || players.asking()) {
			<div
				#bar
				class="bar"
				role="region"
				[attr.aria-label]="'ui.consentBar.your-choices' | transloco"
			>
				@if (askingMeasurement()) {
					<div class="question">
						<p>
							{{ 'ui.consentBar.may-we-count-which' | transloco }}
						</p>

						<div class="choice">
							<button
								type="button"
								class="decline"
								(click)="measurement.decide(false)"
							>
								{{ 'ui.consentBar.no-thanks' | transloco }}
							</button>
							<button
								type="button"
								class="allow"
								(click)="measurement.decide(true)"
							>
								{{ 'ui.consentBar.allow' | transloco }}
							</button>
						</div>
					</div>
				}

				@if (players.asking()) {
					<div class="question">
						<p>
							{{ 'ui.consentBar.may-we-put-youtube' | transloco }}
						</p>

						<div class="choice">
							<button
								type="button"
								class="decline"
								(click)="players.decide(false)"
							>
								{{ 'ui.consentBar.keep-them-off' | transloco }}
							</button>
							<button
								type="button"
								class="allow"
								(click)="players.decide(true)"
							>
								{{ 'ui.consentBar.allow2' | transloco }}
							</button>
						</div>
					</div>
				}

				<p class="note">
					{{ 'ui.consentBar.you-can-change-either' | transloco }}
				</p>
			</div>
		}
	`,
	styles: `
		.bar {
			position: fixed;
			/*
			 * Above the floating YouTube dock (z-index 1000): a question that
			 * gates everything else must not end up behind a player someone
			 * left open.
			 */
			z-index: 1100;
			inset-inline: 0;
			/* A telefonos lapsáv fölé: az sem takarható ki. */
			bottom: calc(var(--mc-tab-bar-height) + var(--mc-tab-bar-inset));
			display: flex;
			flex-direction: column;
			gap: 0.75rem;
			padding: 0.875rem 1.25rem
				calc(
					0.875rem +
						env(safe-area-inset-bottom, 0px) - var(
							--mc-tab-bar-inset
						)
				);
			border-top: 1px solid var(--mc-border);
			background: var(--mc-card-bg);
			backdrop-filter: blur(8px);
			color: var(--mc-text);
			font-family: var(--mc-font-body);
		}

		.question {
			display: flex;
			flex-wrap: wrap;
			gap: 0.75rem 1.5rem;
			align-items: center;
			justify-content: center;
		}

		p {
			max-width: 60ch;
			margin: 0;
			font-size: 0.875rem;
			color: var(--mc-text-muted);
		}

		.note {
			text-align: center;
			font-size: 0.75rem;
			color: var(--mc-text-subtle);
		}

		.choice {
			display: flex;
			gap: 0.5rem;
		}

		button {
			padding: 0.45rem 1.1rem;
			border: 1px solid var(--mc-border-strong);
			border-radius: var(--mc-radius-sm);
			background: transparent;
			color: var(--mc-text);
			font: inherit;
			font-size: 0.875rem;
			cursor: pointer;
			transition: background var(--mc-duration-fast);
		}

		button:hover {
			background: var(--mc-card-bg-hover);
		}

		.allow {
			border-color: var(--mc-primary);
			background: var(--mc-primary);
			color: var(--mc-on-primary);
		}

		.allow:hover {
			background: var(--mc-primary);
			filter: brightness(1.1);
		}
	`,
})
export class ConsentBarComponent {
	protected readonly measurement = inject(MeasurementConsentService);
	protected readonly players = inject(ExternalPlayerConsentService);

	/** Only while the app measures at all and the answer is still missing. */
	protected readonly askingMeasurement = computed(
		() => MEASUREMENT_OFFERED && this.measurement.consented() === null
	);

	private readonly bar = viewChild<ElementRef<HTMLElement>>('bar');

	public constructor() {
		const root = inject(DOCUMENT).documentElement;

		/*
		 * The bar is as tall as its questions wrap — one line on a desk,
		 * five on a phone — so nothing can be told to stand "above it" with
		 * a fixed number. It measures itself and says so on the root.
		 */
		effect((onCleanup) => {
			const bar = this.bar()?.nativeElement;

			if (!bar || typeof ResizeObserver === 'undefined') {
				return;
			}

			const observer = new ResizeObserver(() =>
				root.style.setProperty(
					CONSENT_HEIGHT_PROPERTY,
					`${bar.offsetHeight}px`
				)
			);

			observer.observe(bar);
			onCleanup(() => {
				observer.disconnect();
				root.style.removeProperty(CONSENT_HEIGHT_PROPERTY);
			});
		});
	}
}
