/**
 * What a gateway failure says, in the listener's language (#140).
 *
 * The function sorts the gateway's error into a `reason` and keeps the
 * provider's raw answer in its own log; this side turns the reason into a
 * sentence. Anything without a known reason is not a gateway failure, and the
 * caller says what it would have said before.
 */
const REASONS = [
	'provider-quota',
	'rate-limited',
	'model-unavailable',
	'access',
	'provider-error',
	'unknown',
] as const;

export type GatewayFailureReason = (typeof REASONS)[number];

export function gatewayFailureReason(
	error: unknown
): GatewayFailureReason | null {
	const reason = (error as { details?: { reason?: unknown } } | null)?.details
		?.reason;

	return REASONS.includes(reason as GatewayFailureReason)
		? (reason as GatewayFailureReason)
		: null;
}

/** The translation key of a gateway failure, or null for any other error. */
export function gatewayFailureKey(error: unknown): string | null {
	const reason = gatewayFailureReason(error);

	return reason ? `ui.gateway.${reason}` : null;
}
