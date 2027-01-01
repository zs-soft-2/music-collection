import { pipe, switchMap, tap } from 'rxjs';

import { computed, inject } from '@angular/core';
import { LanguageService } from '@music-collection/core/i18n';
import { tapResponse } from '@ngrx/operators';
import {
	patchState,
	signalStore,
	withComputed,
	withMethods,
	withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { MusicCollectionEntity } from '@music-collection/domain/music-collection/api';
import { MusicCollectionEffect } from '@music-collection/domain/music-collection/core';

import {
	CollectorCardDocument,
	CollectorProfileEffect,
} from '../../data/collector-profile';

import {
	filterWall,
	sortWall,
	toWallCollectionCards,
	toWallCollections,
	toWallEntries,
	dressHunts,
} from './collectors.mapper';
import { WallEntry, WallSort, WallView } from './collectors.model';

interface CollectorsPageState {
	entries: WallEntry[];
	/** Every published collection, unresolved: the other half of the page. */
	definitions: MusicCollectionEntity[];
	/** Which way round the page is read. */
	view: WallView;
	loading: boolean;
	/** The collection the wall is narrowed to, or null for all of them. */
	slug: string | null;
	query: string;
	sort: WallSort;
}

const initialState: CollectorsPageState = {
	entries: [],
	definitions: [],
	view: 'collections',
	loading: true,
	slug: null,
	query: '',
	sort: 'recent',
};

/**
 * The wall of finished collections.
 *
 * The directory is read once — through the sync cache, so a second visit
 * costs nothing until somebody's shelf changes — and everything the page
 * offers afterwards happens in the browser. Sorting and filtering by query
 * would be a read per press of a key and an index per order; the entries are
 * a few hundred bytes each, so the whole list is cheaper than the first
 * query would be.
 */
export const CollectorsPageStore = signalStore(
	withState(initialState),
	withComputed((store) => {
		/**
		 * The rows on show: filtered, sorted, and with the hunts dressed out
		 * of the catalog this page already holds.
		 */
		const shown = computed(() =>
			dressHunts(
				sortWall(
					filterWall(store.entries(), store.slug(), store.query()),
					store.sort()
				),
				store.definitions()
			)
		);

		return {
			shown,
			/** Every collection there is, with who has finished it. */
			cards: computed(() =>
				toWallCollectionCards(store.definitions(), store.entries())
			),
			/** The collections anybody here has finished — the filter row. */
			collections: computed(() => toWallCollections(store.entries())),
			collectorCount: computed(() => store.entries().length),
			/** How many finished collections the wall holds altogether. */
			badgeCount: computed(() =>
				store
					.entries()
					.reduce((total, entry) => total + entry.badges.length, 0)
			),
			empty: computed(() => !store.loading() && shown().length === 0),
		};
	}),
	withMethods(
		(
			store,
			profiles = inject(CollectorProfileEffect),
			definitions = inject(MusicCollectionEffect),
			language = inject(LanguageService)
		) => ({
			load: rxMethod<void>(
				pipe(
					tap(() => patchState(store, { loading: true })),
					switchMap(() =>
						profiles.cards$().pipe(
							tapResponse({
								next: (cards: CollectorCardDocument[]) =>
									patchState(store, {
										entries: toWallEntries(
											cards,
											language.locale()
										),
										loading: false,
									}),
								error: (error) => {
									console.error(
										'Collector directory not read',
										error
									);
									patchState(store, { loading: false });
								},
							})
						)
					)
				)
			),

			/**
			 * The definitions themselves. A collection nobody has finished is
			 * still worth naming — it is the one somebody might go and finish
			 * — and that is what the wall of collectors cannot show. Only the
			 * ones this browser can open, though: a card leading to 0/0 names
			 * a collection the reader was never given the records of.
			 */
			loadDefinitions: rxMethod<void>(
				pipe(
					switchMap(() =>
						definitions.listOpenableDefinitions$().pipe(
							tapResponse({
								next: (published: MusicCollectionEntity[]) =>
									patchState(store, {
										definitions: published,
									}),
								error: (error) =>
									console.error(
										'Collections not read',
										error
									),
							})
						)
					)
				)
			),

			/** Narrows to one collection, or opens the wall up again. */
			selectCollection(slug: string | null): void {
				patchState(store, {
					slug: store.slug() === slug ? null : slug,
				});
			},

			/**
			 * Opens the collectors of one collection: the question a card asks
			 * is "who finished this", and the answer is the other view.
			 */
			showCollectors(slug: string): void {
				patchState(store, { view: 'collectors', slug, query: '' });
			},

			setView(view: WallView): void {
				patchState(store, { view });
			},

			setQuery(query: string): void {
				patchState(store, { query });
			},

			setSort(sort: WallSort): void {
				patchState(store, { sort });
			},
		})
	)
);
