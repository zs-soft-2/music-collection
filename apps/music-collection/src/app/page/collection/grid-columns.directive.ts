import {
	afterRenderEffect,
	DestroyRef,
	Directive,
	ElementRef,
	inject,
	input,
	signal,
} from '@angular/core';

import { countColumns } from './group-span';

/**
 * Says how many columns the grid it stands on has laid out.
 *
 * The columns are the stylesheet's to decide (`auto-fill`, and narrower ones
 * on a phone), so the number is read back from the browser rather than
 * worked out a second time here: a breakpoint kept in two places is a
 * breakpoint that drifts.
 *
 * `[mcGridColumns]` is whether the element is a grid at the moment — it is
 * measured again when that changes, because turning a block into a grid need
 * not resize it and nothing else would say so.
 */
@Directive({
	selector: '[mcGridColumns]',
	exportAs: 'mcGridColumns',
})
export class GridColumnsDirective {
	public readonly isGrid = input(true, { alias: 'mcGridColumns' });

	/** 0 until measured, and wherever the element is not a grid. */
	public readonly columns = signal(0);

	private readonly host =
		inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

	public constructor() {
		afterRenderEffect(() => {
			this.isGrid();
			this.measure();
		});

		// No observer in a test's DOM, or on the server: the count stays 0
		// and every group keeps a row of its own.
		if (typeof ResizeObserver === 'undefined') {
			return;
		}

		const observer = new ResizeObserver(() => this.measure());

		observer.observe(this.host);
		inject(DestroyRef).onDestroy(() => observer.disconnect());
	}

	private measure(): void {
		this.columns.set(
			countColumns(getComputedStyle(this.host).gridTemplateColumns)
		);
	}
}
