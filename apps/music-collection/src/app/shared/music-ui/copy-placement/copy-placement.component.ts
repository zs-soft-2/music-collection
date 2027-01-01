import { I18N_IMPORTS, TextService } from '@music-collection/core/i18n';
import {
	ChangeDetectionStrategy,
	Component,
	ElementRef,
	afterNextRender,
	computed,
	effect,
	inject,
	input,
	linkedSignal,
	output,
	viewChild,
} from '@angular/core';
import {
	CollectionItemPlacement,
	ShelfSide,
	ShelfUnitLayout,
	insertsIn,
	maxPositionIn,
	nextPosition,
	placementAt,
	placementInLayout,
	placementSide,
	spotKey,
	unitSpots,
	unitTitle,
	withHeldInserts,
} from '@music-collection/api';

import { FormatBadgeComponent } from '../format-badge/format-badge.component';
import { ReleaseView } from '@music-collection/ui/music-view';

/** A compartment as the picker draws it: where it is, and what is already in it. */
interface SpotCell {
	key: string;
	row: number;
	column: number;
	label: string;
	/** Copies the collector has filed here by hand. */
	filed: number;
	chosen: boolean;
	/** Inserts stand in it; a copy is filed into one of them instead. */
	hosting: boolean;
}

/**
 * Modal to file a copy into the drawn shelf: which unit, which compartment
 * of it, and how far along that compartment the record stands.
 *
 * The compartment is picked off a drawing of the unit rather than out of a
 * list, because that is how the collector sees the furniture in the room.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-copy-placement',
	imports: [...I18N_IMPORTS, FormatBadgeComponent],
	templateUrl: './copy-placement.component.html',
	styleUrls: ['./copy-placement.component.scss'],
})
export class CopyPlacementComponent {
	private readonly text = inject(TextService);
	public readonly albumTitle = input.required<string>();
	public readonly copy = input.required<ReleaseView>();
	/** The furniture the collector drew in their profile. */
	public readonly units = input.required<readonly ShelfUnitLayout[]>();
	/** Where the collector's other copies stand, so a compartment can say so. */
	public readonly filed = input<readonly CollectionItemPlacement[]>([]);
	public readonly busy = input(false);
	public readonly error = input<string | null>(null);

	/** The place picked, or `null` to leave the filing to the shelf again. */
	public readonly placed = output<CollectionItemPlacement | null>();
	/** Closed by the button, Escape or the page. */
	public readonly closed = output<void>();

	/** Where this copy already stands, as far as the drawn furniture allows. */
	protected readonly standing = computed(() =>
		placementInLayout(this.copy().placement, this.units())
	);

	protected readonly unitId = linkedSignal<string>(
		() => this.standing()?.unitId ?? this.units()[0]?.id ?? ''
	);

	/** Picking another unit clears the compartment: it belonged to the old one. */
	protected readonly spot = linkedSignal<
		string,
		{ row: number; column: number } | null
	>({
		source: this.unitId,
		computation: (unitId) => {
			const standing = this.standing();

			return standing && standing.unitId === unitId
				? { row: standing.row, column: standing.column }
				: null;
		},
	});

	/**
	 * Which wall of the compartment the copy leans on. A compartment is
	 * filled from the left, so that is where a copy goes unless the collector
	 * says otherwise — and one already standing against the right wall is
	 * offered the wall it is standing against.
	 */
	protected readonly side = linkedSignal<
		{ unitId: string; spot: { row: number; column: number } | null },
		ShelfSide
	>({
		source: () => ({ unitId: this.unitId(), spot: this.spot() }),
		computation: ({ unitId, spot }) => {
			const standing = this.standing();

			return spot &&
				standing &&
				standing.unitId === unitId &&
				standing.row === spot.row &&
				standing.column === spot.column
				? placementSide(standing)
				: 'left';
		},
	});

	/**
	 * Where along the compartment the record goes, counted from the wall it
	 * leans on: where it already stands, or behind whatever is filed against
	 * that same wall.
	 */
	protected readonly position = linkedSignal<
		{
			unitId: string;
			spot: { row: number; column: number } | null;
			side: ShelfSide;
		},
		number
	>({
		source: () => ({
			unitId: this.unitId(),
			spot: this.spot(),
			side: this.side(),
		}),
		computation: ({ unitId, spot, side }) => {
			const standing = this.standing();

			if (!spot) {
				return 1;
			}
			if (
				standing &&
				standing.unitId === unitId &&
				standing.row === spot.row &&
				standing.column === spot.column &&
				placementSide(standing) === side
			) {
				return standing.position;
			}
			const unit = this.units().find((drawn) => drawn.id === unitId);

			return unit
				? nextPosition(this.filed(), unit, spot.row, spot.column, side)
				: 1;
		},
	});

	protected readonly unit = computed(
		() => this.units().find((drawn) => drawn.id === this.unitId()) ?? null
	);

	/**
	 * How far along a compartment of this unit a copy can be filed. It is
	 * the unit's own: a cassette tower goes much further along than a
	 * record cubby does.
	 */
	protected readonly maxPosition = computed(() => {
		const unit = this.unit();

		return unit ? maxPositionIn(unit) : 1;
	});

	/** The chosen unit drawn out, compartment by compartment. */
	protected readonly cells = computed<SpotCell[]>(() => {
		const unit = this.unit();

		if (!unit) {
			return [];
		}

		const here = this.spot();
		const counts = new Map<string, number>();

		for (const placement of this.filed()) {
			const key = spotKey(
				placement.unitId,
				placement.row,
				placement.column
			);

			counts.set(key, (counts.get(key) ?? 0) + 1);
		}

		const held = withHeldInserts(this.units());
		const t = this.text.translator();

		return unitSpots(unit).map((cell) => ({
			key: spotKey(cell.unitId, cell.row, cell.column),
			row: cell.row,
			column: cell.column,
			label: t('ui.copyPlacement.spot', {
				row: cell.row,
				slot: cell.column,
			}),
			filed: counts.get(spotKey(cell.unitId, cell.row, cell.column)) ?? 0,
			chosen:
				!!here && here.row === cell.row && here.column === cell.column,
			hosting: insertsIn(held, cell).length > 0,
		}));
	});

	/** Each unit as the picker names it; an insert after its shelf, too. */
	protected readonly titles = computed(
		() =>
			new Map(
				this.units().map((drawn) => [
					drawn.id,
					unitTitle(
						drawn,
						this.units(),
						this.text.translator()('common.shelf')
					),
				])
			)
	);

	protected readonly canPlace = computed(
		() => !!this.spot() && !!this.unit() && !this.busy()
	);

	private readonly dialog =
		viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

	public constructor() {
		afterNextRender(() => this.dialog().nativeElement.showModal());

		// Escape must not close the dialog halfway through the write.
		effect((onCleanup) => {
			const dialog = this.dialog().nativeElement;
			const busy = this.busy();
			const onCancel = (event: Event) => {
				if (busy) {
					event.preventDefault();
				}
			};

			dialog.addEventListener('cancel', onCancel);
			onCleanup(() => dialog.removeEventListener('cancel', onCancel));
		});
	}

	protected close(): void {
		if (!this.busy()) {
			this.dialog().nativeElement.close();
		}
	}

	protected pick(row: number, column: number): void {
		this.spot.set({ row, column });
	}

	protected lean(side: ShelfSide): void {
		this.side.set(side);
	}

	protected onPosition(event: Event): void {
		const value = Number((event.target as HTMLInputElement).value);

		this.position.set(
			Number.isFinite(value)
				? Math.min(this.maxPosition(), Math.max(1, Math.round(value)))
				: 1
		);
	}

	protected submit(): void {
		const spot = this.spot();

		if (spot && this.canPlace()) {
			this.placed.emit(
				placementAt(
					{
						unitId: this.unitId(),
						row: spot.row,
						column: spot.column,
					},
					this.side(),
					this.position()
				)
			);
		}
	}

	/** Takes the place back; the shelf files the copy again. */
	protected takeOff(): void {
		if (!this.busy()) {
			this.placed.emit(null);
		}
	}
}
