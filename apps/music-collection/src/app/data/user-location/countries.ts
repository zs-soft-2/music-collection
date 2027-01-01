import { COUNTRY_POSITIONS } from './country-atlas';

/**
 * The countries a collector can say they are in. The codes and the points
 * their pins sit on are generated (`tools/generators/build-country-atlas.mjs`);
 * the names come from the browser (`Intl.DisplayNames`), in the language the
 * app is set to (pass `LanguageService.locale()`), so there is no name list
 * to maintain. Without a locale the browser's own language is used. A code
 * the browser cannot name is left out rather than shown as itself.
 */
export interface Country {
	/** ISO 3166-1 alpha-2, e.g. "HU". */
	code: string;
	name: string;
}

const names = new Map<string, Intl.DisplayNames | null>();
const sorted = new Map<string, Country[]>();

function displayNames(locale?: string): Intl.DisplayNames | null {
	const key = locale ?? '';

	if (!names.has(key)) {
		try {
			names.set(key, new Intl.DisplayNames(locale, { type: 'region' }));
		} catch {
			// No ICU data for regions: the codes stand in for the names.
			names.set(key, null);
		}
	}

	return names.get(key) ?? null;
}

/** The name of a country, or its code where the browser has no name. */
export function countryName(code: string, locale?: string): string {
	try {
		return displayNames(locale)?.of(code) ?? code;
	} catch {
		return code;
	}
}

/** Where the country's pin sits, as [longitude, latitude]. */
export function countryPosition(code: string): [number, number] | null {
	return COUNTRY_POSITIONS[code] ?? null;
}

/** Every country that can be named, in the reader's alphabetical order. */
export function countries(locale?: string): Country[] {
	const key = locale ?? '';
	let list = sorted.get(key);

	if (!list) {
		list = Object.keys(COUNTRY_POSITIONS)
			.map((code) => ({ code, name: countryName(code, locale) }))
			.filter((country) => country.name !== country.code)
			.sort((one, other) => one.name.localeCompare(other.name, locale));
		sorted.set(key, list);
	}

	return list;
}

export function isCountryCode(code: unknown): code is string {
	return typeof code === 'string' && code in COUNTRY_POSITIONS;
}

/**
 * Where a collector said they are, as stored: the name is put together on
 * the page, so it follows the language the reader switches to.
 */
export interface Place {
	city: string | null;
	/** ISO 3166-1 alpha-2; null when only a city was shared. */
	countryCode: string | null;
}

/** "Budapest, Hungary" in `locale`, as much of it as is known. */
export function placeName(
	place: Place | null | undefined,
	locale?: string
): string | null {
	if (!place) {
		return null;
	}

	const country = place.countryCode
		? countryName(place.countryCode, locale)
		: null;

	if (place.city && country) {
		return `${place.city}, ${country}`;
	}

	return place.city || country;
}
