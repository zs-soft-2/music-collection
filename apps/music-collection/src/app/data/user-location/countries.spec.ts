import { countries, countryName, placeName } from './countries';

describe('country names', () => {
	it('names a country in the language asked for', () => {
		expect(countryName('HU', 'en-GB')).toBe('Hungary');
		expect(countryName('HU', 'hu-HU')).toBe('Magyarország');
		expect(countryName('HU', 'de-DE')).toBe('Ungarn');
	});

	it('keeps a separate, sorted list for each language', () => {
		const english = countries('en-GB');
		const hungarian = countries('hu-HU');

		expect(english.find((country) => country.code === 'DE')?.name).toBe(
			'Germany'
		);
		expect(hungarian.find((country) => country.code === 'DE')?.name).toBe(
			'Németország'
		);
		expect(countries('en-GB')).toBe(english);
	});
});

describe('placeName', () => {
	it('puts the city before the country', () => {
		expect(
			placeName({ city: 'Budapest', countryCode: 'HU' }, 'en-GB')
		).toBe('Budapest, Hungary');
	});

	it('follows the language it is given', () => {
		expect(placeName({ city: null, countryCode: 'HU' }, 'de-DE')).toBe(
			'Ungarn'
		);
	});

	it('says as much as was shared', () => {
		expect(placeName({ city: 'Szeged', countryCode: null }, 'en-GB')).toBe(
			'Szeged'
		);
		expect(placeName(null, 'en-GB')).toBeNull();
	});
});
