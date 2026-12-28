import { Observable } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import {
	AlbumEntity,
	AlbumEntityAdd,
	AlbumDataService,
	AlbumEntityUpdate,
	AlbumExternalProfile,
	AlbumExternalTrack,
	AlbumExternalTracks,
	AlbumStateService,
	ExternalSource,
	SpotifyApplyRequest,
	SpotifyApplyResponse,
	SpotifyMatchRequest,
	SpotifyMatchResponse,
	YoutubeAlbumApplyRequest,
	YoutubeAlbumApplyResponse,
	YoutubeAlbumMatchRequest,
	YoutubeAlbumMatchResponse,
	YoutubeVideoSearchRequest,
	YoutubeVideoSearchResponse,
	AlbumTrackAdd,
	AlbumTrackDraft,
	ReleaseTrackDraft,
	TrackEntity,
	SearchParams,
} from '@music-collection/api';
import { select, Store } from '@ngrx/store';

import * as albumActions from './album.actions';
import * as fromAlbum from './album.reducer';
import * as albumSelectors from './album.selectors';

@Injectable()
export class AlbumStateServiceImpl extends AlbumStateService {
	private albumDataService = inject(AlbumDataService);
	private store = inject<Store<fromAlbum.AlbumPartialState>>(Store);

	public dispatchAddEntityAction(album: AlbumEntityAdd): void {
		this.store.dispatch(albumActions.addAlbum({ album }));
	}

	public dispatchChangeNewEntityButtonEnabled(enabled: boolean): void {
		this.store.dispatch(
			albumActions.changeNewEntityButtonEnabled({ enabled })
		);
	}

	public dispatchDeleteEntityAction(album: AlbumEntity): void {
		this.store.dispatch(albumActions.deleteAlbum({ album }));
	}

	public dispatchListEntitiesAction(): void {
		this.store.dispatch(albumActions.listAlbums());
	}

	public dispatchLoadEntitiesByIdsAction(uids: string[]): void {
		throw new Error('Method not implemented.');
	}

	public dispatchLoadEntityAction(uid: string): void {
		this.store.dispatch(albumActions.loadAlbum({ uid }));
	}

	public dispatchLookupByName(term: string): void {
		this.store.dispatch(albumActions.lookupByName({ term }));
	}

	public dispatchSearch(params: SearchParams): void {
		this.store.dispatch(albumActions.search({ params }));
	}

	public dispatchSelectAlbumAction(album: AlbumEntity): void {
		this.store.dispatch(albumActions.selectAlbum({ album }));
	}

	public dispatchSetSelectedEntityIdAction(entityId: string): void {
		this.store.dispatch(
			albumActions.setSelectedAlbumId({ albumId: entityId })
		);
	}

	public dispatchUpdateEntityAction(album: AlbumEntityUpdate): void {
		this.store.dispatch(albumActions.updateAlbum({ album }));
	}

	public fetchExternalProfile$(
		artistName: string,
		name: string
	): Observable<AlbumExternalProfile | null> {
		return this.albumDataService.fetchExternalProfile$(artistName, name);
	}

	public fetchExternalTracks$(
		artistName: string,
		name: string
	): Observable<AlbumExternalTracks | null> {
		return this.albumDataService.fetchExternalTracks$(artistName, name);
	}

	public matchSpotify$(
		request: Omit<SpotifyMatchRequest, 'kind'>
	): Observable<SpotifyMatchResponse> {
		return this.albumDataService.matchSpotify$(request);
	}

	public applySpotifyTrackIds$(
		request: Omit<SpotifyApplyRequest, 'kind'>
	): Observable<SpotifyApplyResponse> {
		return this.albumDataService.applySpotifyTrackIds$(request);
	}

	public matchYoutube$(
		request: Omit<YoutubeAlbumMatchRequest, 'kind'>
	): Observable<YoutubeAlbumMatchResponse> {
		return this.albumDataService.matchYoutube$(request);
	}

	public applyYoutubeTrackIds$(
		request: Omit<YoutubeAlbumApplyRequest, 'kind'>
	): Observable<YoutubeAlbumApplyResponse> {
		return this.albumDataService.applyYoutubeTrackIds$(request);
	}

	public searchYoutubeVideos$(
		request: Omit<YoutubeVideoSearchRequest, 'kind' | 'target'>
	): Observable<YoutubeVideoSearchResponse> {
		return this.albumDataService.searchYoutubeVideos$(request);
	}

	public listTracks$(albumUid: string): Observable<TrackEntity[]> {
		return this.albumDataService.listTracks$(albumUid);
	}

	public saveTracks(
		albumUid: string,
		tracks: AlbumExternalTrack[],
		existing: TrackEntity[],
		source: ExternalSource
	): Promise<void> {
		return this.albumDataService.saveTracks(
			albumUid,
			tracks,
			existing,
			source
		);
	}

	public saveAlbumTrack(track: AlbumTrackDraft): Promise<void> {
		return this.albumDataService.saveAlbumTrack(track);
	}

	public addAlbumTrack(
		track: AlbumTrackAdd,
		albumTracks: TrackEntity[]
	): Promise<TrackEntity> {
		return this.albumDataService.addAlbumTrack(track, albumTracks);
	}

	public deleteAlbumTrack(
		uid: string,
		albumTracks: TrackEntity[]
	): Promise<void> {
		return this.albumDataService.deleteAlbumTrack(uid, albumTracks);
	}

	public listReleaseTracks$(releaseUid: string): Observable<TrackEntity[]> {
		return this.albumDataService.listReleaseTracks$(releaseUid);
	}

	public saveReleaseTrack(track: ReleaseTrackDraft): Promise<void> {
		return this.albumDataService.saveReleaseTrack(track);
	}

	public deleteReleaseTrack(uid: string): Promise<void> {
		return this.albumDataService.deleteReleaseTrack(uid);
	}

	public isLoading$(): Observable<boolean> {
		return this.store.pipe(select(albumSelectors.isLoading));
	}

	public selectEntities$(): Observable<AlbumEntity[]> {
		return this.store.pipe(select(albumSelectors.selectAllAlbum));
	}

	public selectEntityById$(uid: string): Observable<AlbumEntity | undefined> {
		return this.store.pipe(
			select(albumSelectors.selectAlbumById(), { uid })
		);
	}

	public selectNewEntityButtonEnabled$(): Observable<boolean> {
		return this.store.pipe(select(albumSelectors.isNewEntityButtonEnabled));
	}

	public selectLookupLoading$(): Observable<boolean> {
		return this.store.pipe(select(albumSelectors.selectLookupLoading));
	}

	public selectSearchResult$(): Observable<AlbumEntity[]> {
		return this.store.pipe(select(albumSelectors.selectSearchResult));
	}

	public selectSelectedEntity$(): Observable<AlbumEntity | undefined> {
		return this.store.pipe(select(albumSelectors.selectAlbum));
	}

	public selectSelectedEntityID$(): Observable<string> {
		return this.store.pipe(select(albumSelectors.getSelectedId));
	}

	public selectSelectedEntityId$(): Observable<string> {
		throw new Error('Method not implemented.');
	}
}
