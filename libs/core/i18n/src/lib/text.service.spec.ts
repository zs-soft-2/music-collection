import { registerLocaleData } from '@angular/common';
import localeDe from '@angular/common/locales/de';
import localeEnGb from '@angular/common/locales/en-GB';
import localeHu from '@angular/common/locales/hu';
import { TestBed } from '@angular/core/testing';

import { LanguageEnum } from './language';
import { LanguageService } from './language.service';
import { TextService } from './text.service';
import { provideI18nTesting } from './testing';

describe('TextService dates', () => {
	let text: TextService;
	let language: LanguageService;

	beforeAll(() => {
		registerLocaleData(localeHu);
		registerLocaleData(localeEnGb);
		registerLocaleData(localeDe);
	});

	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({ providers: [provideI18nTesting()] });
		text = TestBed.inject(TextService);
		language = TestBed.inject(LanguageService);
		language.choose(LanguageEnum.en);
	});

	// The third of April, so a day-first and a month-first reading differ.
	const april = new Date(2026, 3, 3);

	it('formats in the language in force, and follows a switch', () => {
		const english = text.date()(april, 'longDate');

		language.choose(LanguageEnum.hu);

		expect(english).toContain('April');
		expect(text.date()(april, 'longDate')).toContain('április');
	});

	it('gives the year alone for a year-only catalog date', () => {
		const yearOnly = new Date(1983, 0, 1);

		expect(text.catalogDate()(yearOnly)).toBe('1983');
		expect(text.catalogDate()(yearOnly.getTime())).toBe('1983');
	});

	it('gives the whole date when the day is known', () => {
		expect(text.catalogDate()(april)).toBe(text.date()(april, 'longDate'));
	});

	it('gives nothing for a value that is not a date', () => {
		expect(text.catalogDate()('not a date')).toBe('');
	});
});
