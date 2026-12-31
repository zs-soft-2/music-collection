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
	templateUrl: './profile-youtube-music.component.html',
	styleUrl: './profile-youtube-music.component.scss',
})
export class ProfileYoutubeMusicComponent {
	protected readonly player = inject(PlayerStore);
}
