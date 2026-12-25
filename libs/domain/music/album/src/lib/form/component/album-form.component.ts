import { I18N_IMPORTS } from '@music-collection/core/i18n';
import { Observable } from 'rxjs';

import {
	ChangeDetectionStrategy,
	Component,
	OnInit,
	computed,
	inject,
} from '@angular/core';
import {
	AlbumExternalField,
	AlbumFormParams,
	BaseComponent,
} from '@music-collection/api';
import { ImageUrlPreviewComponent } from '@music-collection/ui/image-url-preview';

import { AlbumFormService } from './album-form.service';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Bind } from 'primeng/bind';
import { AutoComplete } from 'primeng/autocomplete';
import type { AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { InputText } from 'primeng/inputtext';
import { Textarea } from 'primeng/textarea';
import { Select } from 'primeng/select';
import { DatePicker } from 'primeng/datepicker';
import { MultiSelect } from 'primeng/multiselect';
import { Image } from 'primeng/image';
import { Button } from 'primeng/button';
import { Checkbox } from 'primeng/checkbox';
import { Dialog } from 'primeng/dialog';
import { AsyncPipe } from '@angular/common';

@Component({
	changeDetection: ChangeDetectionStrategy.OnPush,
	providers: [AlbumFormService],
	selector: 'mc-album-form',
	templateUrl: './album-form.component.html',
	styleUrls: ['./album-form.component.scss'],
	imports: [
		...I18N_IMPORTS,
		FormsModule,
		ReactiveFormsModule,
		Bind,
		AutoComplete,
		InputText,
		Textarea,
		Select,
		DatePicker,
		MultiSelect,
		Image,
		ImageUrlPreviewComponent,
		Button,
		Checkbox,
		Dialog,
		AsyncPipe,
	],
})
export class AlbumFormComponent extends BaseComponent implements OnInit {
	private componentService = inject(AlbumFormService);

	public params$!: Observable<AlbumFormParams>;

	public readonly duplicate = this.componentService.duplicate;
	public readonly externalComparison =
		this.componentService.externalComparison;
	public readonly externalError = this.componentService.externalError;
	public readonly externalLoading = this.componentService.externalLoading;
	public readonly canMatchSpotify = this.componentService.canMatchSpotify;
	public readonly spotifyLoading = this.componentService.spotifyLoading;
	public readonly spotifyMessage = this.componentService.spotifyMessage;
	public readonly spotifyCandidates = this.componentService.spotifyCandidates;
	public readonly spotifyCredentialsOpen =
		this.componentService.spotifyCredentialsOpen;
	public readonly spotifySongs = this.componentService.spotifySongs;
	public readonly spotifyTicked = this.componentService.spotifyTicked;
	public readonly hasSelectedExternalRow = computed(
		() => !!this.externalComparison()?.rows.some((row) => row.selected)
	);

	public applyExternal(): void {
		this.componentService.applyExternal();
	}

	public cancel(): void {
		this.componentService.cancel();
	}

	public closeExternal(): void {
		this.componentService.closeExternal();
	}

	public chooseSpotifyCandidate(id: string): void {
		void this.componentService.chooseSpotifyCandidate(id);
	}

	public toggleSpotifySong(trackUid: string): void {
		this.componentService.toggleSpotifySong(trackUid);
	}

	public confirmSpotifySongs(): void {
		void this.componentService.confirmSpotifySongs();
	}

	public closeSpotifySongs(): void {
		this.componentService.closeSpotifySongs();
	}

	public closeSpotifyCandidates(): void {
		this.componentService.closeSpotifyCandidates();
	}

	public openSpotifyCredentials(): void {
		this.componentService.openSpotifyCredentials();
	}

	public closeSpotifyCredentials(): void {
		this.componentService.closeSpotifyCredentials();
	}

	public saveSpotifyCredentials(
		clientId: string,
		clientSecret: string
	): void {
		void this.componentService.saveSpotifyCredentials({
			clientId,
			clientSecret,
		});
	}

	public findOnSpotify(): void {
		void this.componentService.findOnSpotify();
	}

	public loadExternal(): void {
		void this.componentService.loadExternal();
	}

	public openDuplicate(): void {
		this.componentService.openDuplicate();
	}

	public toggleExternalRow(field: AlbumExternalField): void {
		this.componentService.toggleExternalRow(field);
	}

	public ngOnInit(): void {
		this.params$ = this.componentService.init$();
	}

	public submit(): void {
		this.componentService.submit();
	}

	public searchArtist(event: AutoCompleteCompleteEvent): void {
		this.componentService.searchArtist(event['query']);
	}

	public searchDocument(event: AutoCompleteCompleteEvent): void {
		this.componentService.searchDocument(event['query']);
	}
}
