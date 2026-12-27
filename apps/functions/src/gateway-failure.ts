/**
 * A gateway hibájának besorolása, egy helyen (#140).
 *
 * A gateway válasza a szolgáltató nyers szövegét is hozhatja — egy kimerült
 * Google-keretnél például egy JSON-t `UNKNOWN` kóddal. Ez a naplóba való, nem
 * a felületre: a kliens a `reason`-ből fordított mondatot mutat, a function
 * pedig csak egy rövid, angol tartalék-mondatot ad mellé.
 */

import { ZsAiError } from '@zssz-soft/zs-ai-sdk';

import { logger } from 'firebase-functions/v2';
import { FunctionsErrorCode, HttpsError } from 'firebase-functions/v2/https';

/** Amit a kliens egy gateway-hibáról tud; ebből lesz a fordított mondat. */
export type GatewayFailureReason =
	/** A szolgáltató vagy a gateway kerete, számlázása elfogyott. */
	| 'provider-quota'
	/** Túl sok kérés: magától elmúlik. */
	| 'rate-limited'
	/** A kért modell, minőségi sáv vagy képesség nem elérhető. */
	| 'model-unavailable'
	/** A gateway kulcsa vagy a bérlő nem használható. */
	| 'access'
	/** A szolgáltató vagy a hálózat hibázott. */
	| 'provider-error'
	| 'unknown';

const BY_CODE: Record<string, GatewayFailureReason> = {
	OVER_QUOTA: 'provider-quota',
	BILLING_BLOCKED: 'provider-quota',
	SUBSCRIPTION_EXPIRED: 'provider-quota',
	ENTITLEMENT_MISSING: 'provider-quota',
	RATE_LIMITED: 'rate-limited',
	MODEL_NOT_ENTITLED: 'model-unavailable',
	TENANT_ALLOWANCE_EMPTY: 'model-unavailable',
	QUALITY_PROFILE_UNAVAILABLE: 'model-unavailable',
	CAPABILITY_UNAVAILABLE: 'model-unavailable',
	NOT_SUPPORTED: 'model-unavailable',
	WEB_SEARCH_UNSUPPORTED: 'model-unavailable',
	STRUCTURED_OUTPUT_UNSUPPORTED: 'model-unavailable',
	UNAUTHORIZED: 'access',
	TENANT_SUSPENDED: 'access',
	TENANT_DELETED: 'access',
	PROVIDER_ERROR: 'provider-error',
	TIMEOUT: 'provider-error',
	NETWORK_ERROR: 'provider-error',
	CONNECT_ERROR: 'provider-error',
	NO_OUTPUT: 'provider-error',
	STRUCTURED_OUTPUT_INVALID: 'provider-error',
};

/**
 * A szolgáltató kimerült keretének nyoma a szövegben. A gateway ilyenkor
 * nem mindig nevez meg okot (`UNKNOWN`), a Google viszont a saját
 * válaszában kimondja.
 */
const QUOTA_TEXT = /RESOURCE_EXHAUSTED|insufficient_quota|quota exceeded/i;

const HTTPS_CODE: Record<GatewayFailureReason, FunctionsErrorCode> = {
	'provider-quota': 'resource-exhausted',
	'rate-limited': 'resource-exhausted',
	'model-unavailable': 'failed-precondition',
	access: 'failed-precondition',
	'provider-error': 'unavailable',
	unknown: 'internal',
};

/** Tartalék, ha a kliens nem ismeri a `reason`-t. */
const FALLBACK: Record<GatewayFailureReason, string> = {
	'provider-quota': 'The AI service has run out of credit.',
	'rate-limited': 'The AI service is busy. Try again in a minute.',
	'model-unavailable': 'The chosen AI model is not available.',
	access: 'The AI service refused this app.',
	'provider-error': 'The AI service failed. Try again later.',
	unknown: 'The AI service refused the request.',
};

export function classifyGatewayFailure(error: unknown): GatewayFailureReason {
	if (!(error instanceof ZsAiError)) {
		return 'unknown';
	}

	const byCode = error.code ? BY_CODE[error.code] : undefined;

	if (byCode) {
		return byCode;
	}

	if (error.status === 402 || QUOTA_TEXT.test(error.message)) {
		return 'provider-quota';
	}

	if (error.status === 429) {
		return 'rate-limited';
	}

	if (error.status !== undefined && error.status >= 500) {
		return 'provider-error';
	}

	return 'unknown';
}

/**
 * A gateway-hibából kliensnek szóló `HttpsError`. A nyers üzenet a naplóba
 * kerül, a `details` a besorolást és a gateway kódját viszi.
 *
 * @param what mi nem sikerült, a naplónak (például „a szám képe”)
 */
export function gatewayHttpsError(error: unknown, what: string): HttpsError {
	const reason = classifyGatewayFailure(error);
	const code = error instanceof ZsAiError ? (error.code ?? null) : null;
	const status = error instanceof ZsAiError ? (error.status ?? null) : null;

	logger.warn(
		`A gateway hibája (${what}): ${reason}, ${code ?? '-'}, ${status ?? '-'}: ` +
			(error instanceof Error ? error.message : String(error))
	);

	return new HttpsError(HTTPS_CODE[reason], FALLBACK[reason], {
		reason,
		code,
	});
}

/** A tartalék-mondat, ahol nem `HttpsError` megy tovább (a motívumírás). */
export function gatewayFailureMessage(error: unknown): string {
	return FALLBACK[classifyGatewayFailure(error)];
}
