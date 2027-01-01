import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '@music-collection/core/i18n';

import { Place, placeName } from '../../data/user-location';

/**
 * A collector's place in the language in force: `{{ who.place | mcPlace }}`.
 * Impure like the app's other language pipes, so a switch redraws it
 * without the page reading the collectors again.
 */
@Pipe({ name: 'mcPlace', pure: false })
export class McPlacePipe implements PipeTransform {
	private readonly language = inject(LanguageService);

	public transform(place: Place | null | undefined): string | null {
		return placeName(place, this.language.locale());
	}
}
