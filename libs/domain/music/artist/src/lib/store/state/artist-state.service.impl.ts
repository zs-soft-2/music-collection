import { Observable } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import {
	AlbumEntity,
	AlbumEntityAdd,
	ArtistEntity,
	ArtistEntityAdd,
	ArtistEntityUpdate,
	ArtistDataService,
	ArtistExternalAlbum,
	ArtistExternalCandidate,
	ArtistExternalProfile,
	ArtistExternalQuery,
	ArtistStateService,
	SearchParams,
	type YoutubeVideoSearchRequest,
	type YoutubeVideoSearchResponse,
} from '@music-collection/api';
import { select, Store } from '@ngrx/store';

import * as artistActions from './artist.actions';
import * as fromArtist from './artist.reducer';
import * as artistSelectors from './artist.selectors';

@Injectable()
export class ArtistStateServiceImpl extends ArtistStateService {
	private artistDataService = inject(ArtistDataService);
	private store = inject<Store<fromArtist.ArtistPartialState>>(Store);

	public dispatchAddAlbumsAction(albums: AlbumEntityAdd[]): void {
		this.store.dispatch(artistActions.addAlbums({ albums }));
	}

	public dispatchAddEntityAction(artist: ArtistEntityAdd): void {
		this.store.dispatch(artistActions.addArtist({ artist }));
	}

	public dispatchChangeNewEntityButtonEnabled(enabled: boolean): void {
		this.store.dispatch(
			artistActions.changeNewEntityButtonEnabled({ enabled })
		);
	}

	public dispatchDeleteEntityAction(artist: ArtistEntity): void {
		this.store.dispatch(artistActions.deleteArtist({ artist }));
	}

	public dispatchListAlbumsByIdAction(uid: string): void {
		this.store.dispatch(artistActions.listAlbumsById({ uid }));
	}

	public dispatchListEntitiesAction(): void {
		this.store.dispatch(artistActions.listArtists());
	}

	public dispatchLoadEntitiesByIdsAction(uids: string[]): void {
		throw new Error('Method not implemented.');
	}

	public dispatchLoadEntityAction(uid: string): void {
		this.store.dispatch(artistActions.loadArtist({ uid }));
	}

	public dispatchLookupByName(term: string): void {
		this.store.dispatch(artistActions.lookupByName({ term }));
	}

	public dispatchSearch(params: SearchParams): void {
		this.store.dispatch(artistActions.search({ params }));
	}

	public dispatchSelectArtistAction(artist: ArtistEntity): void {
		this.store.dispatch(artistActions.selectArtist({ artist }));
	}

	public dispatchSetSelectedEntityIdAction(entityId: string): void {
		this.store.dispatch(
			artistActions.setSelectedArtistId({ artistId: entityId })
		);
	}

	public dispatchUpdateEntityAction(artist: ArtistEntityUpdate): void {
		this.store.dispatch(artistActions.updateArtist({ artist }));
	}

	public fetchExternalAlbums$(
		query: ArtistExternalQuery
	): Observable<ArtistExternalAlbum[]> {
		return this.artistDataService.fetchExternalAlbums$(query);
	}

	public fetchExternalProfile$(
		query: ArtistExternalQuery
	): Observable<ArtistExternalProfile | null> {
		return this.artistDataService.fetchExternalProfile$(query);
	}

	public searchExternalArtists$(
		query: ArtistExternalQuery
	): Observable<ArtistExternalCandidate[]> {
		return this.artistDataService.searchExternalArtists$(query);
	}

	public searchYoutubeVideos$(
		request: Omit<YoutubeVideoSearchRequest, 'kind' | 'target'>
	): Observable<YoutubeVideoSearchResponse> {
		return this.artistDataService.searchYoutubeVideos$(request);
	}

	public isLoading$(): Observable<boolean> {
		throw new Error('Method not implemented.');
	}

	public selectAlbumsById$(artistId: string): Observable<AlbumEntity[]> {
		return this.store.pipe(
			select(artistSelectors.selectAlbumsById(artistId))
		);
	}

	public selectEntities$(): Observable<ArtistEntity[]> {
		return this.store.pipe(select(artistSelectors.selectAllArtist));
	}

	public selectEntityById$(
		uid: string
	): Observable<ArtistEntity | undefined> {
		return this.store.pipe(select(artistSelectors.selectArtistById(uid)));
	}

	public selectNewEntityButtonEnabled$(): Observable<boolean> {
		return this.store.pipe(
			select(artistSelectors.isNewEntityButtonEnabled)
		);
	}

	public selectLookupLoading$(): Observable<boolean> {
		return this.store.pipe(select(artistSelectors.selectLookupLoading));
	}

	public selectSearchResult$(): Observable<ArtistEntity[]> {
		return this.store.pipe(select(artistSelectors.selectSearchResult));
	}

	public selectSelectedEntity$(): Observable<ArtistEntity | undefined> {
		return this.store.pipe(select(artistSelectors.selectArtist));
	}

	public selectSelectedEntityID$(): Observable<string> {
		return this.store.pipe(select(artistSelectors.getSelectedId));
	}

	public selectSelectedEntityId$(): Observable<string> {
		throw new Error('Method not implemented.');
	}
}
