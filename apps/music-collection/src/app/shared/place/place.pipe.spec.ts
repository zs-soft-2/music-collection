import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { LanguageEnum, LanguageService } from '@music-collection/core/i18n';
import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { Place } from '../../data/user-location';
import { McPlacePipe } from './place.pipe';

@Component({
	selector: 'mc-place-host',
	imports: [McPlacePipe],
	template: `<span>{{ place | mcPlace }}</span>`,
})
class PlaceHostComponent {
	public place: Place | null = { city: 'Budapest', countryCode: 'HU' };
}

describe('McPlacePipe', () => {
	it('names the place again when the language changes', () => {
		localStorage.clear();
		TestBed.configureTestingModule({
			imports: [PlaceHostComponent],
			providers: [provideI18nTesting()],
		});
		const language = TestBed.inject(LanguageService);
		const fixture = TestBed.createComponent(PlaceHostComponent);
		const text = () =>
			(fixture.nativeElement as HTMLElement).textContent?.trim();

		language.choose(LanguageEnum.en);
		fixture.detectChanges();
		expect(text()).toBe('Budapest, Hungary');

		language.choose(LanguageEnum.de);
		fixture.detectChanges();
		expect(text()).toBe('Budapest, Ungarn');
	});

	it('shows nothing where nothing was shared', () => {
		TestBed.configureTestingModule({
			imports: [PlaceHostComponent],
			providers: [provideI18nTesting()],
		});
		const fixture = TestBed.createComponent(PlaceHostComponent);

		fixture.componentInstance.place = null;
		fixture.detectChanges();

		expect((fixture.nativeElement as HTMLElement).textContent?.trim()).toBe(
			''
		);
	});
});
