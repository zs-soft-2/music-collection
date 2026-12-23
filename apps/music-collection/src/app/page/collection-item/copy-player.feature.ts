import { DestroyRef, computed, effect, inject } from '@angular/core';
import type { CollectionItemEntity, TrackEntity } from '@music-collection/api';
import {
	signalStoreFeature,
	type,
	withComputed,
	withHooks,
	withMethods,
} from '@ngrx/signals';

import {
	PlayRequest,
	PlayerStore,
	albumPlayRequest,
} from '../../shared/player';

/**
 * The copy page's side of the app's one player: it tells the player which
 * record this copy is a recording of, marks the track playing now, and hands
 * the play over. The page starts nothing itself (see `mc-page-play-button`).
 */
export function withCopyPlayer() {
	return signalStoreFeature(
		{
			state: type<{
				item: CollectionItemEntity | null;
				tracks: TrackEntity[];
			}>(),
		},
		withComputed((store, player = inject(PlayerStore)) => ({
			/** Our id of the album's track playing now. */
			playingTrackId: computed(() => {
				const now = player.now();

				return now && now.albumId === store.item()?.release?.album?.uid
					? now.trackId
					: null;
			}),
			/** The player has something to play on this page. */
			playable: computed(() => player.pagePlayable()),
		})),
		withMethods((store, player = inject(PlayerStore)) => ({
			/** Plays one track of the album, from the tracklist. */
			playTrack(trackId: string): Promise<void> {
				return player.playPageTrack(trackId);
			},
		})),
		withHooks({
			onInit(store, player = inject(PlayerStore)) {
				// The player gets ready for the album this copy is of.
				let page: PlayRequest | null = null;
				effect(() => {
					const album = store.item()?.release?.album;

					page = album
						? albumPlayRequest(album, store.tracks())
						: null;
					player.setPage(page);
				});
				inject(DestroyRef).onDestroy(() => player.clearPage(page));
			},
		})
	);
}
