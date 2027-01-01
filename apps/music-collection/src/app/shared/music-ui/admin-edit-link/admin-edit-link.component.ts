import { I18N_IMPORTS, TextService } from '@music-collection/core/i18n';
import { filter, map } from 'rxjs';

import {
	ChangeDetectionStrategy,
	Component,
	computed,
	inject,
	input,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { RETURN_URL_PARAM } from '@music-collection/api';

import { AdminAccessService } from './admin-access.service';

/** Az admin felület entitás-útvonalai (/admin/<entitás>/edit/:id). */
export type AdminEditEntity =
	| 'artist'
	| 'album'
	| 'release'
	| 'label'
	| 'musician'
	| 'collection-item'
	| 'wishlist-item'
	| 'document';

/** Az entitás neve a képernyőolvasó szövegében — fordítási kulcs. */
const ENTITY_NAMES: Record<AdminEditEntity, string> = {
	artist: 'ui.adminEditLink.entity.artist',
	album: 'ui.adminEditLink.entity.album',
	release: 'ui.adminEditLink.entity.release',
	label: 'ui.adminEditLink.entity.label',
	musician: 'ui.adminEditLink.entity.musician',
	'collection-item': 'ui.adminEditLink.entity.collection-item',
	'wishlist-item': 'ui.adminEditLink.entity.wishlist-item',
	document: 'ui.adminEditLink.entity.document',
};

/**
 * „Edit in admin” link a nézeti oldalakról közvetlenül az entitás admin
 * szerkesztőjére — csak adminnak jelenik meg. Magával viszi az oldal címét,
 * a szerkesztő bezárásakor ide tér vissza. A `button` változat a
 * fejlécekbe, az `icon` a kártyákra és sorokra való.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-admin-edit-link',
	imports: [...I18N_IMPORTS, RouterLink],
	host: {
		'[class.is-icon]': "variant() === 'icon'",
		'[hidden]': '!visible()',
	},
	template: `
		@if (visible()) {
			<a
				class="edit"
				[routerLink]="['/admin', entity(), 'edit', id()]"
				[queryParams]="queryParams()"
				[attr.aria-label]="ariaLabel()"
				[attr.title]="variant() === 'icon' ? ariaLabel() : null"
			>
				<i class="pi pi-pencil" aria-hidden="true"></i>
				@if (variant() === 'button') {
					<span>{{
						'ui.adminEditLink.edit-in-admin' | transloco
					}}</span>
				}
			</a>
		}
	`,
	styles: `
		:host {
			display: inline-flex;
		}

		/*
		 * A \`button\` változat mérete három hangolóból jön. Az alapérték a
		 * visszafogott, fejlécbe való gomb; ahol a link a lap saját gombjai
		 * közé kerül (pl. a kezdőlap reflektorfénye), ott a befoglaló sor
		 * állítja át ezeket, és a link felveszi a szomszédai méretét.
		 */
		.edit {
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			height: var(--mc-admin-edit-height, 36px);
			box-sizing: border-box;
			padding: 0 var(--mc-admin-edit-padding-x, 0.875rem);
			border: 1px solid var(--mc-border-strong);
			border-radius: var(--mc-radius-md);
			background: color-mix(in srgb, var(--mc-bg) 60%, transparent);
			color: var(--mc-text);
			font-size: var(--mc-admin-edit-font-size, 0.8125rem);
			font-weight: 600;
			text-decoration: none;
			white-space: nowrap;
			backdrop-filter: blur(6px);

			&:hover {
				background: var(--mc-surface-2);
			}

			i {
				font-size: inherit;
			}
		}

		:host(.is-icon) .edit {
			width: var(--mc-circle-xs);
			height: var(--mc-circle-xs);
			justify-content: center;
			padding: 0;
			border-radius: 9999px;
		}

		/*
		 * A fejléc sarkában 1100px alatt csak az ikonnak van helye: a teljes
		 * felirat telefonon a borítóra, tableten a hosszú címre lógott. A szöveg a képernyőolvasónak
		 * megmarad.
		 */
		@media (max-width: 1099px) {
			:host(.mc-hero-admin) .edit {
				position: relative;
				justify-content: center;
				width: var(--mc-admin-edit-height, 36px);
				padding: 0;
				border-radius: 50%;
			}

			:host(.mc-hero-admin) .edit span {
				position: absolute;
				width: 1px;
				height: 1px;
				overflow: hidden;
				clip-path: inset(50%);
				white-space: nowrap;
			}
		}
	`,
})
export class AdminEditLinkComponent {
	private readonly adminAccess = inject(AdminAccessService);
	private readonly router = inject(Router);
	private readonly text = inject(TextService);

	private readonly currentUrl = toSignal(
		this.router.events.pipe(
			filter((event) => event instanceof NavigationEnd),
			map(() => this.router.url)
		),
		{ initialValue: this.router.url }
	);

	public readonly entity = input.required<AdminEditEntity>();
	public readonly id = input.required<string | null | undefined>();
	/** Mit szerkesztünk — a képernyőolvasó és a tooltip szövegéhez. */
	public readonly name = input<string>('');
	public readonly variant = input<'button' | 'icon'>('button');

	protected readonly visible = computed(
		() => this.adminAccess.isAdmin() && !!this.id()
	);

	protected readonly queryParams = computed(() => ({
		[RETURN_URL_PARAM]: this.currentUrl(),
	}));

	protected readonly ariaLabel = computed(() => {
		const t = this.text.translator();
		const name = this.name();
		const entity = t(ENTITY_NAMES[this.entity()]);

		return name
			? t('ui.adminEditLink.edit-entity-named', { entity, name })
			: t('ui.adminEditLink.edit-entity', { entity });
	});
}
