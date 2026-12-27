const mockWarn = jest.fn();

jest.mock('firebase-functions/v2', () => ({
	logger: { info: jest.fn(), warn: mockWarn, error: jest.fn() },
}));

jest.mock('firebase-functions/v2/https', () => ({
	HttpsError: class HttpsError extends Error {
		constructor(
			public readonly code: string,
			message: string,
			public readonly details?: unknown
		) {
			super(message);
		}
	},
}));

import { ZsAiError } from '@zssz-soft/zs-ai-sdk';

import {
	classifyGatewayFailure,
	gatewayFailureMessage,
	gatewayHttpsError,
} from './gateway-failure';

/** Amit a Google adott 2026-12-27-én egy kimerült keretnél, a gateway kódja nélkül. */
const GOOGLE_402 =
	'{"error":{"code":402,"message":"[redacted]","status":"RESOURCE_EXHAUSTED"}} [400]';

describe('classifyGatewayFailure', () => {
	it('a kimerült Google-keretet ok nélkül is felismeri', () => {
		expect(
			classifyGatewayFailure(new ZsAiError(GOOGLE_402, 'UNKNOWN', 402))
		).toBe('provider-quota');
		expect(
			classifyGatewayFailure(new ZsAiError(GOOGLE_402, 'UNKNOWN'))
		).toBe('provider-quota');
	});

	it.each([
		['OVER_QUOTA', 429, 'provider-quota'],
		['BILLING_BLOCKED', 402, 'provider-quota'],
		['RATE_LIMITED', 429, 'rate-limited'],
		['QUALITY_PROFILE_UNAVAILABLE', 409, 'model-unavailable'],
		['MODEL_NOT_ENTITLED', 403, 'model-unavailable'],
		['UNAUTHORIZED', 401, 'access'],
		['PROVIDER_ERROR', 503, 'provider-error'],
		['TIMEOUT', undefined, 'provider-error'],
	])('%s → %s', (code, status, expected) => {
		expect(classifyGatewayFailure(new ZsAiError('x', code, status))).toBe(
			expected
		);
	});

	it('a gateway kódja előbb dönt, mint a státusz', () => {
		expect(
			classifyGatewayFailure(new ZsAiError('x', 'RATE_LIMITED', 429))
		).toBe('rate-limited');
		expect(classifyGatewayFailure(new ZsAiError('x', 'UNKNOWN', 429))).toBe(
			'rate-limited'
		);
		expect(classifyGatewayFailure(new ZsAiError('x', 'UNKNOWN', 502))).toBe(
			'provider-error'
		);
	});

	it('ami nem gateway-hiba, vagy nem sorolható be, az unknown', () => {
		expect(classifyGatewayFailure(new Error('baj'))).toBe('unknown');
		expect(classifyGatewayFailure(new ZsAiError('x', 'UNKNOWN', 400))).toBe(
			'unknown'
		);
	});
});

describe('gatewayHttpsError', () => {
	beforeEach(() => mockWarn.mockClear());

	it('a kliens a besorolást kapja, a nyers szöveget nem', () => {
		const error = gatewayHttpsError(
			new ZsAiError(GOOGLE_402, 'UNKNOWN', 402),
			'a szám képe'
		) as unknown as { code: string; message: string; details: unknown };

		expect(error.code).toBe('resource-exhausted');
		expect(error.details).toEqual({
			reason: 'provider-quota',
			code: 'UNKNOWN',
		});
		expect(error.message).not.toContain('RESOURCE_EXHAUSTED');
		expect(error.message).not.toContain('{');
	});

	it('a nyers szöveg a naplóba kerül', () => {
		gatewayHttpsError(
			new ZsAiError(GOOGLE_402, 'UNKNOWN', 402),
			'a szám képe'
		);

		expect(mockWarn).toHaveBeenCalledTimes(1);
		expect(mockWarn.mock.calls[0][0]).toContain('a szám képe');
		expect(mockWarn.mock.calls[0][0]).toContain('RESOURCE_EXHAUSTED');
	});

	it('a beállítatlan sáv előfeltétel, nem belső hiba', () => {
		const error = gatewayHttpsError(
			new ZsAiError('x', 'QUALITY_PROFILE_UNAVAILABLE', 409),
			'a jelvény'
		) as unknown as { code: string };

		expect(error.code).toBe('failed-precondition');
	});
});

describe('gatewayFailureMessage', () => {
	it('rövid mondat, a szolgáltató szövege nélkül', () => {
		const message = gatewayFailureMessage(
			new ZsAiError(GOOGLE_402, 'UNKNOWN', 402)
		);

		expect(message).toBe('The AI service has run out of credit.');
	});
});
