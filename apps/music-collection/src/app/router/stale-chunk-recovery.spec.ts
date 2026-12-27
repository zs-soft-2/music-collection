import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationError } from '@angular/router';

import {
	STALE_CHUNK_RELOAD_KEY,
	isChunkLoadError,
	recoverFromStaleChunk,
} from './stale-chunk-recovery';

/** What webpack throws when a lazy page's file is not there any more. */
const chunkError = (): Error =>
	Object.assign(new Error('Loading chunk 9846 failed.\n(error: /9846.js)'), {
		name: 'ChunkLoadError',
	});

describe('isChunkLoadError', () => {
	it.each([
		['webpack', chunkError()],
		['webpack, by message', new Error('Loading CSS chunk 12 failed.')],
		[
			'Chrome',
			new TypeError('Failed to fetch dynamically imported module: /x.js'),
		],
		['Safari', new TypeError('Importing a module script failed.')],
	])('recognises a missing page on %s', (_, error) => {
		expect(isChunkLoadError(error)).toBe(true);
	});

	it('leaves every other failure alone', () => {
		expect(isChunkLoadError(new Error('Cannot match any routes'))).toBe(
			false
		);
		expect(isChunkLoadError(undefined)).toBe(false);
	});
});

describe('recoverFromStaleChunk', () => {
	let assign: jest.Mock;
	let onLine: boolean;
	let storage: Map<string, string>;

	const fail = (error: unknown, url = '/album/a1'): void =>
		TestBed.runInInjectionContext(() =>
			recoverFromStaleChunk(new NavigationError(1, url, error))
		);

	beforeEach(() => {
		assign = jest.fn();
		onLine = true;
		storage = new Map();

		const view = {
			location: { assign },
			navigator: {
				get onLine() {
					return onLine;
				},
			},
			sessionStorage: {
				getItem: (key: string) => storage.get(key) ?? null,
				setItem: (key: string, value: string) =>
					storage.set(key, value),
			},
		};

		TestBed.configureTestingModule({
			providers: [{ provide: DOCUMENT, useValue: { defaultView: view } }],
		});
	});

	afterEach(() => jest.useRealTimers());

	it('loads the page that was asked for afresh', () => {
		fail(chunkError(), '/album/a1?tab=tracks');

		expect(assign).toHaveBeenCalledWith('/album/a1?tab=tracks');
		expect(storage.has(STALE_CHUNK_RELOAD_KEY)).toBe(true);
	});

	it('does nothing for a failure a reload would not mend', () => {
		fail(new Error('Cannot match any routes'));

		expect(assign).not.toHaveBeenCalled();
	});

	it('does not reload offline', () => {
		onLine = false;

		fail(chunkError());

		expect(assign).not.toHaveBeenCalled();
	});

	it('does not reload again when the fresh load fails the same way', () => {
		jest.useFakeTimers({ now: 1_000_000 });
		fail(chunkError());
		jest.setSystemTime(1_005_000);

		fail(chunkError());

		expect(assign).toHaveBeenCalledTimes(1);
	});

	it('reloads again for a later release', () => {
		jest.useFakeTimers({ now: 1_000_000 });
		fail(chunkError());
		jest.setSystemTime(1_000_000 + 60_000);

		fail(chunkError());

		expect(assign).toHaveBeenCalledTimes(2);
	});
});
