import { gatewayFailureKey, gatewayFailureReason } from './gateway-failure';

const failure = (details: unknown) => ({
	code: 'functions/resource-exhausted',
	message: 'The AI service has run out of credit.',
	details,
});

describe('gatewayFailureKey', () => {
	it('turns the reason the function sent into a translation key', () => {
		expect(gatewayFailureKey(failure({ reason: 'provider-quota' }))).toBe(
			'ui.gateway.provider-quota'
		);
		expect(gatewayFailureKey(failure({ reason: 'unknown' }))).toBe(
			'ui.gateway.unknown'
		);
	});

	it('leaves every other error to the caller', () => {
		expect(gatewayFailureKey(failure({ reason: 'quota' }))).toBeNull();
		expect(gatewayFailureKey(failure(undefined))).toBeNull();
		expect(gatewayFailureKey(new Error('offline'))).toBeNull();
		expect(gatewayFailureKey(null)).toBeNull();
	});
});

describe('gatewayFailureReason', () => {
	it('knows the reasons the function sorts into', () => {
		expect(gatewayFailureReason(failure({ reason: 'rate-limited' }))).toBe(
			'rate-limited'
		);
	});
});
