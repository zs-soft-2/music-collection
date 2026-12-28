import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	linkedSignal,
	output,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18N_IMPORTS } from '@music-collection/core/i18n';
import type { YoutubeVideoResult } from '@music-collection/api';

import { Button } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { RadioButton } from 'primeng/radiobutton';
import { Skeleton } from 'primeng/skeleton';

/** One found video, and whether the list being filled already holds it. */
export interface YoutubeVideoPickerRow extends YoutubeVideoResult {
	alreadyIn: boolean;
}

export type YoutubeVideoPickerMode = 'single' | 'multi';

/** How many placeholder rows stand in for the results while they load. */
const SKELETON_ROWS = 4;

/**
 * The video search window of the album, track and artist forms (#138): the
 * found videos with thumbnail, title, channel, length and year.
 *
 * `multi` lets several be ticked ("Hozzáadás (n)"); `single` lets one be chosen
 * ("Ezt használom"). A video the list already holds is shown greyed out and
 * cannot be chosen. The caller's service prepares the rows (which are already
 * in) and decides what a confirmation does; this window keeps only the ticks.
 */
@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	selector: 'mc-youtube-video-picker',
	templateUrl: './youtube-video-picker.component.html',
	styleUrls: ['./youtube-video-picker.component.scss'],
	imports: [
		...I18N_IMPORTS,
		Button,
		Checkbox,
		Dialog,
		FormsModule,
		RadioButton,
		Skeleton,
	],
})
export class YoutubeVideoPickerComponent {
	public readonly visible = input(false);
	public readonly rows = input<readonly YoutubeVideoPickerRow[]>([]);
	public readonly mode = input<YoutubeVideoPickerMode>('multi');
	public readonly loading = input(false);
	/** A translation key shown instead of the rows (e.g. no result). */
	public readonly message = input<string | null>(null);
	/** What was searched, for the title. */
	public readonly query = input('');

	/** The chosen ids, in the order of the rows. */
	public readonly confirm = output<string[]>();
	public readonly dismiss = output<void>();

	/** The ticked ids; a new result list starts with none. */
	public readonly chosen = linkedSignal<
		readonly YoutubeVideoPickerRow[],
		ReadonlySet<string>
	>({
		source: this.rows,
		computation: () => new Set<string>(),
	});

	public readonly skeletons = Array.from(
		{ length: SKELETON_ROWS },
		(_, at) => at
	);

	public readonly chosenCount = computed(() => this.chosen().size);

	/** The radio group's value in single mode. */
	public readonly singleChoice = computed(
		() => [...this.chosen()][0] ?? null
	);

	public toggle(row: YoutubeVideoPickerRow): void {
		if (row.alreadyIn) {
			return;
		}

		this.chosen.update((chosen) => {
			if (this.mode() === 'single') {
				return new Set([row.id]);
			}

			const next = new Set(chosen);

			if (!next.delete(row.id)) next.add(row.id);

			return next;
		});
	}

	public submit(): void {
		const chosen = this.chosen();
		const ids = this.rows()
			.filter((row) => !row.alreadyIn && chosen.has(row.id))
			.map((row) => row.id);

		if (ids.length) {
			this.confirm.emit(ids);
		}
	}

	public close(): void {
		this.dismiss.emit();
	}

	public watchUrl(id: string): string {
		return `https://www.youtube.com/watch?v=${id}`;
	}

	public thumbnail(row: YoutubeVideoPickerRow): string {
		return row.thumbnailUrl ?? `https://i.ytimg.com/vi/${row.id}/mqdefault.jpg`;
	}

	/** "4:13" or "1:02:03"; empty when the length is unknown. */
	public duration(seconds: number | null): string {
		if (seconds === null) {
			return '';
		}

		const pad = (part: number) => String(part).padStart(2, '0');
		const hours = Math.floor(seconds / 3600);
		const minutes = Math.floor((seconds % 3600) / 60);
		const rest = seconds % 60;

		return hours
			? `${hours}:${pad(minutes)}:${pad(rest)}`
			: `${minutes}:${pad(rest)}`;
	}
}
