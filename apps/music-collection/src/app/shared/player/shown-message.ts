import type { Translator } from '@music-collection/core/i18n';

/**
 * A player message as the reader sees it. What our own code reports is a
 * translation key; what a source hands over (Spotify's SDK, the browser)
 * is its own text already, and stays as it came.
 */
export function shownMessage(
	message: string | null,
	t: Translator
): string | null {
	return message?.startsWith('ui.') ? t(message) : message;
}
