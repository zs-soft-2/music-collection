import { Translator } from '@music-collection/core/i18n';

import { gatewayFailureKey } from '../../../shared/gateway-failure';

/**
 * What the write callables can refuse, in the admin's words (as keys). The code comes
 * back as `functions/<code>`; anything unlisted is a failure the admin can do
 * nothing about, so it gets the general sentence.
 */
const ERRORS: Record<string, string> = {
	'already-exists': 'ui.musicCollectionAdmin.error.already-exists',
	'failed-precondition': 'ui.musicCollectionAdmin.error.failed-precondition',
	'invalid-argument': 'ui.musicCollectionAdmin.error.invalid-argument',
	'not-found': 'ui.musicCollectionAdmin.error.not-found',
	'permission-denied': 'ui.musicCollectionAdmin.error.permission-denied',
	// A badge generation runs on our bill, so the day has a ceiling.
	'resource-exhausted': 'ui.musicCollectionAdmin.error.resource-exhausted',
	internal: 'ui.musicCollectionAdmin.error.internal',
};

/** Without a translator the key itself comes back — only a test asks so. */
const asKey: Translator = (key) => key;

export function describeWriteError(
	error: unknown,
	translate: Translator = asKey
): string {
	const code = ((error as { code?: string })?.code ?? '').replace(
		/^functions\//,
		''
	);
	const message = (error as { message?: string })?.message;

	// A validálási hiba mondata a szerveren pontosabb, mint bármi itt.
	if (
		(code === 'invalid-argument' || code === 'failed-precondition') &&
		message
	) {
		return message;
	}

	return translate(ERRORS[code] ?? 'ui.musicCollectionAdmin.error.unknown');
}

/**
 * Amit egy rajzolás hibájából az admin lát.
 *
 * A `describeWriteError` az `internal`-t egy kész mondatra cseréli, és jól
 * teszi: a legtöbb íráshiba olyasmi, amivel ő nem tud kezdeni semmit. Egy
 * rajzolás viszont más. A szerver pontosan tudja, mi jött vissza a
 * gatewaytől — és a próbapadon épp az a kérdés, mit írjon át a következő
 * próbához. Ezért ami okot hoz magával, annak az üzenete kimegy a képernyőre.
 */
export interface DrawFailure {
	message: string;
	/** `no-image`, `unexpected-shape`, a gateway besorolása (#140) — vagy semmi. */
	reason: string | null;
}

export function describeDrawError(
	error: unknown,
	translate?: Translator
): DrawFailure {
	const reason = (error as { details?: { reason?: unknown } })?.details
		?.reason;
	const message = (error as { message?: string })?.message;

	// A gateway hibáját a function besorolja; a mondat a kliensé, a
	// szolgáltató nyers válasza a function naplójáé (#140).
	const gatewayKey = gatewayFailureKey(error);

	if (gatewayKey && translate && typeof reason === 'string') {
		return { message: translate(gatewayKey), reason };
	}

	return typeof reason === 'string' && message
		? { message, reason }
		: { message: describeWriteError(error, translate), reason: null };
}
