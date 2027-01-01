import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18N_IMPORTS, TextService } from '@music-collection/core/i18n';

import {
	AdminAccessService,
	AdminEditLinkComponent,
	ProposeLinkComponent,
	FormatBadgeComponent,
	RarityBadgeComponent,
} from '../../shared/music-ui';
import { EntityFact, EntityFactsComponent } from '../../shared/entity-view';
import { PageBreadcrumbComponent } from '../../shared/page-breadcrumb';
import { ReleaseRarityAdminComponent } from './component/release-rarity-admin/release-rarity-admin.component';
import { ReleasePageStore } from './release-page.store';
import { CoverFallbackDirective } from '../../shared/image';

/**
 * The pressing page: one edition of an album, read next to its siblings.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [ReleasePageStore],
	selector: 'mc-release-page',
	templateUrl: './release-page.component.html',
	styleUrls: ['./release-page.component.scss'],
	imports: [
		CoverFallbackDirective,
		...I18N_IMPORTS,
		PageBreadcrumbComponent,
		RouterLink,
		EntityFactsComponent,
		FormatBadgeComponent,
		RarityBadgeComponent,
		ReleaseRarityAdminComponent,
		AdminEditLinkComponent,
		ProposeLinkComponent,
	],
})
export class ReleasePageComponent {
	private readonly text = inject(TextService);

	protected readonly store = inject(ReleasePageStore);
	protected readonly admin = inject(AdminAccessService);

	protected readonly facts = computed<EntityFact[]>(() => {
		const pressing = this.store.pressing();
		const releasedAt = this.store.releasedAt();
		const t = this.text.translator();
		const catalogDate = this.text.catalogDate();

		return [
			{
				labelKey: 'fact.album',
				value: pressing?.albumName ?? null,
				link: pressing?.albumUid ? ['/album', pressing.albumUid] : null,
			},
			{
				labelKey: 'fact.artist',
				value: pressing?.artistName ?? null,
				link: pressing?.artistUid
					? ['/artist', pressing.artistUid]
					: null,
			},
			{
				labelKey: 'fact.label',
				value: pressing?.labelName ?? null,
				link: pressing?.labelUid ? ['/label', pressing.labelUid] : null,
			},
			{ labelKey: 'fact.country', value: pressing?.country ?? null },
			{
				labelKey: 'fact.format',
				value: pressing?.formatDescription ?? null,
			},
			{
				labelKey: 'fact.released',
				value: releasedAt ? catalogDate(releasedAt) : null,
			},
			{
				labelKey: 'fact.discogs',
				value: this.store.discogsUrl()
					? t('fact.openThePressing')
					: null,
				href: this.store.discogsUrl(),
			},
		];
	});
}
