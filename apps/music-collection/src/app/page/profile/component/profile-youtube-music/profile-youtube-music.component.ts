import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18N_IMPORTS } from '@music-collection/core/i18n';

import { PlayerStore } from '../../../../shared/player';

/**
 * The YouTube Music switch. Only the collector knows whether they subscribe
 * — YouTube tells an embedding page nothing about the viewer — so they say
 * it here, once, and the player offers YouTube Music next to Spotify from
 * then on.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-profile-youtube-music',
	imports: [...I18N_IMPORTS],
	template: `
		<label class="switch">
			<input
				type="checkbox"
				data-testid="youtube-music-subscribed"
				[checked]="player.youtubeMusicSubscribed()"
				(change)="
					player.setYoutubeMusicSubscribed(
						$any($event.target).checked
					)
				"
			/>
			{{ 'page.profile.youtube-music-subscribed' | transloco }}
		</label>
	`,
	styles: `
		.switch {
			display: flex;
			align-items: center;
			gap: 0.5rem;
			font-size: 0.875rem;
			color: var(--mc-text-muted);
			cursor: pointer;

			input {
				accent-color: var(--mc-primary);
			}
		}
	`,
})
export class ProfileYoutubeMusicComponent {
	protected readonly player = inject(PlayerStore);
}
