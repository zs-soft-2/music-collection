import { scanQuotaMessage } from './scan-error';

/** Hands the key back, so the test names the sentence without the words. */
const t = (key: string) => key;

/** A callable error as `@angular/fire` hands it over. */
const failure = (code: string, source?: string) => ({
	code,
	...(source ? { details: { source } } : {}),
});

describe('scanQuotaMessage', () => {
	it('speaks up when the collector has spent their day', () => {
		expect(
			scanQuotaMessage(
				failure('functions/resource-exhausted', 'quota'),
				t
			)
		).toBe('page.scan.quota-spent');
	});

	it('says it is off when scanning is switched off', () => {
		expect(
			scanQuotaMessage(
				failure('functions/failed-precondition', 'quota'),
				t
			)
		).toBe('page.scan.quota-off');
	});

	/**
	 * The point of the `source`: a busy Discogs and a busy model arrive under
	 * the same code, and for those the collector should try again — so they
	 * must not read that their day is over.
	 */
	it('leaves a busy service to the page', () => {
		expect(
			scanQuotaMessage(
				failure('functions/resource-exhausted', 'discogs'),
				t
			)
		).toBeNull();
		expect(
			scanQuotaMessage(
				failure('functions/resource-exhausted', 'vision'),
				t
			)
		).toBeNull();
		expect(scanQuotaMessage(failure('functions/internal'), t)).toBeNull();
	});

	it('survives an error that is not one of ours', () => {
		expect(scanQuotaMessage(null, t)).toBeNull();
		expect(scanQuotaMessage(new Error('offline'), t)).toBeNull();
	});
});
