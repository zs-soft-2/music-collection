import type { Firestore } from 'firebase-admin/firestore';

import { writeYoutubeTrackIds } from './youtube-track-writer';

jest.mock('firebase-admin/firestore', () => ({
	FieldValue: { serverTimestamp: () => 'SERVER_TIME' },
}));

interface Stored {
	exists: boolean;
	youtubeMusicVideoId?: string;
	youtubeVideoId?: string;
}

function fakeDatabase(tracks: Record<string, Stored>) {
	const updates: { id: string; data: Record<string, unknown> }[] = [];
	const sets: { path: string; data: unknown }[] = [];
	const transaction = {
		get: jest.fn(async (ref: { id: string }) => ({
			exists: tracks[ref.id]?.exists ?? false,
			get: (field: string) =>
				(
					tracks[ref.id] as unknown as
						Record<string, unknown> | undefined
				)?.[field],
		})),
		update: jest.fn((ref: { id: string }, data: Record<string, unknown>) =>
			updates.push({ id: ref.id, data })
		),
		set: jest.fn((ref: { path: string }, data: unknown) =>
			sets.push({ path: ref.path, data })
		),
	};
	const database = {
		collection: (name: string) => ({
			doc: (id: string) => ({ id, path: `${name}/${id}` }),
		}),
		runTransaction: jest.fn((work: (t: unknown) => unknown) =>
			work(transaction)
		),
	} as unknown as Firestore;

	return { database, updates, sets };
}

describe('writeYoutubeTrackIds (AC-3)', () => {
	it('stamp-pel ír, és a track feature-t pontosan egyszer érinti', async () => {
		const { database, updates, sets } = fakeDatabase({
			t1: { exists: true },
			t2: { exists: true },
		});

		const written = await writeYoutubeTrackIds(database, [
			{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
			{ trackUid: 't2', youtubeMusicVideoId: 'bbbbbbbbbbb' },
		]);

		expect(written).toBe(2);
		expect(updates).toEqual([
			{
				id: 't1',
				data: {
					youtubeMusicVideoId: 'aaaaaaaaaaa',
					updatedAt: 'SERVER_TIME',
				},
			},
			{
				id: 't2',
				data: {
					youtubeMusicVideoId: 'bbbbbbbbbbb',
					updatedAt: 'SERVER_TIME',
				},
			},
		]);
		expect(sets).toEqual([
			{
				path: 'sync/catalog',
				data: { modifiedAt: { track: 'SERVER_TIME' } },
			},
		]);
	});

	it('a közben azonosítót kapott számot nem írja felül, és ha semmit nem írt, nem érint', async () => {
		const { database, updates, sets } = fakeDatabase({
			t1: { exists: true, youtubeMusicVideoId: 'mar-van' },
			t2: { exists: false },
		});

		const written = await writeYoutubeTrackIds(database, [
			{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
			{ trackUid: 't2', youtubeMusicVideoId: 'bbbbbbbbbbb' },
		]);

		expect(written).toBe(0);
		expect(updates).toEqual([]);
		expect(sets).toEqual([]);
	});

	it('a nyilvános videó nem akadály, és ahhoz nem nyúl (#145, AC-1)', async () => {
		const { database, updates } = fakeDatabase({
			t1: { exists: true, youtubeVideoId: 'publicvideo' },
		});

		const written = await writeYoutubeTrackIds(database, [
			{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
		]);

		expect(written).toBe(1);
		expect(updates).toEqual([
			{
				id: 't1',
				data: {
					youtubeMusicVideoId: 'aaaaaaaaaaa',
					updatedAt: 'SERVER_TIME',
				},
			},
		]);
		expect(updates[0].data).not.toHaveProperty('youtubeVideoId');
	});

	it('üres listára nem nyit tranzakciót', async () => {
		const { database } = fakeDatabase({});

		await expect(writeYoutubeTrackIds(database, [])).resolves.toBe(0);
		expect(database.runTransaction).not.toHaveBeenCalled();
	});
});
