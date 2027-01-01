import { I18N_IMPORTS, TextService } from '@music-collection/core/i18n';
import { Observable } from 'rxjs';

import {
	ChangeDetectionStrategy,
	Component,
	OnInit,
	computed,
	inject,
} from '@angular/core';
import { CollectionItemFormParams, BaseComponent } from '@music-collection/api';

import { CollectionItemFormService } from './collection-item-form.service';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Bind } from 'primeng/bind';
import { AutoComplete } from 'primeng/autocomplete';
import type { AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import type { InputNumberInputEvent } from 'primeng/inputnumber';
import type { SelectChangeEvent } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { Button } from 'primeng/button';
import { InputNumber } from 'primeng/inputnumber';
import { Select } from 'primeng/select';
import { AsyncPipe } from '@angular/common';

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [CollectionItemFormService],
	selector: 'mc-collection-item-form',
	templateUrl: './collection-item-form.component.html',
	styleUrls: ['./collection-item-form.component.scss'],
	imports: [
		...I18N_IMPORTS,
		FormsModule,
		ReactiveFormsModule,
		Bind,
		AutoComplete,
		DatePicker,
		Button,
		InputNumber,
		Select,
		AsyncPipe,
	],
})
export class CollectionItemFormComponent
	extends BaseComponent
	implements OnInit
{
	private componentService = inject(CollectionItemFormService);
	private readonly text = inject(TextService);

	public params$!: Observable<CollectionItemFormParams>;

	/** The two walls of a compartment a copy can lean on. */
	public readonly sideOptions = computed(() => {
		const translate = this.text.translator();

		return [
			{
				value: 'left',
				label: translate('ui.collectionItemForm.left-wall'),
			},
			{
				value: 'right',
				label: translate('ui.collectionItemForm.right-wall'),
			},
		];
	});

	public cancel(): void {
		this.componentService.cancel();
	}

	public ngOnInit(): void {
		this.params$ = this.componentService.init$();
	}

	public submit(): void {
		this.componentService.submit();
	}

	public searchRelease(event: AutoCompleteCompleteEvent): void {
		this.componentService.searchRelease(event['query']);
	}

	/** Another piece of furniture; the compartment goes with the old one. */
	public chooseUnit(event: SelectChangeEvent): void {
		this.componentService.chooseUnit(event['value']);
	}

	public chooseSpot(event: SelectChangeEvent): void {
		this.componentService.chooseSpot(event['value']);
	}

	/** Which wall of the compartment the copy leans on. */
	public chooseSide(event: SelectChangeEvent): void {
		this.componentService.chooseSide(
			event['value'] === 'right' ? 'right' : 'left'
		);
	}

	public choosePosition(event: InputNumberInputEvent): void {
		this.componentService.choosePosition(Number(event['value']));
	}

	public clearPlace(): void {
		this.componentService.clearPlace();
	}
}
