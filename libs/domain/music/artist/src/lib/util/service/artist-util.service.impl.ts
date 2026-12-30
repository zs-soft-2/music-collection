import { Injectable, inject } from '@angular/core';
import {
	AbstractControl,
	FormBuilder,
	FormGroup,
	ValidationErrors,
	Validators,
} from '@angular/forms';
import {
	AlbumEntityAdd,
	ArtistEntity,
	ArtistEntityAdd,
	ArtistDiscogs,
	ArtistEntityUpdate,
	ArtistExternalAlbum,
	ArtistModel,
	ArtistModelAdd,
	ArtistModelUpdate,
	ArtistUtilService,
	DEFAULT_ARTIST_TYPE,
	EntityQuantityEntity,
	EntityQuantityEntityUpdate,
	EntityTypeEnum,
	formatYoutubeVideoList,
	invalidYoutubeVideoLines,
	parseYoutubeVideoIdList,
	toDiscogsArtistId,
	toMusicBrainzId,
} from '@music-collection/api';

/** The video field takes one YouTube video link or id per line. */
function youtubeVideosValidator(
	control: AbstractControl
): ValidationErrors | null {
	const invalid = invalidYoutubeVideoLines(control.value);

	return invalid.length ? { youtubeVideos: { line: invalid[0] } } : null;
}

/** The video ids of the field; null when there are none. */
function toYoutubeVideoIds(text: unknown): string[] | null {
	const ids = parseYoutubeVideoIdList(typeof text === 'string' ? text : null);

	return ids.length ? ids : null;
}

@Injectable()
export class ArtistUtilServiceImpl extends ArtistUtilService {
	private formBuilder = inject(FormBuilder);

	public _sort = (a: ArtistEntity, b: ArtistEntity): number =>
		a.name < b.name ? 1 : -1;

	public convertEntityAddToModelAdd(entity: ArtistEntityAdd): ArtistModelAdd {
		return {
			...entity,
			formedIn: entity.formedIn?.toISOString() ?? null,
			searchParameters: this.createSearchParameters(entity.name),
		};
	}

	public convertEntityToModel(entity: ArtistEntity): ArtistModel {
		return {
			...entity,
			formedIn: entity.formedIn?.toISOString() ?? null,
			searchParameters: this.createSearchParameters(entity.name),
		};
	}

	public convertEntityUpdateToModelUpdate(
		entity: ArtistEntityUpdate
	): ArtistModelUpdate {
		return {
			...entity,
			formedIn: entity.formedIn?.toISOString(),
			searchParameters: this.createSearchParameters(entity.name || ''),
		};
	}

	public convertModelAddToEntityAdd(model: ArtistModelAdd): ArtistEntityAdd {
		return {
			...model,
			formedIn: model.formedIn ? new Date(model.formedIn) : null,
		};
	}

	public convertModelToEntity(model: ArtistModel): ArtistEntity {
		return {
			...model,
			formedIn: model.formedIn ? new Date(model.formedIn) : null,
			youtubeVideoIds: model.youtubeVideoIds ?? null,
		};
	}

	public convertModelUpdateToEntityUpdate(
		model: ArtistModelUpdate
	): ArtistEntityUpdate {
		const entity: ArtistEntityUpdate = {
			uid: model.uid,
			entityType: model.entityType,
		};

		if (model.artistType) {
			entity.artistType = model.artistType;
		}

		if (model.country) {
			entity.country = model.country;
		}

		if (model.formedIn) {
			entity.formedIn = new Date(model.formedIn);
		}

		if (model.description) {
			entity.description = model.description;
		}

		if (model.discogs !== undefined) {
			entity.discogs = model.discogs;
		}

		if (model.headerImage) {
			entity.headerImage = model.headerImage;
		}

		if (model.imageUrl !== undefined) {
			entity.imageUrl = model.imageUrl;
		}

		if (model.mainImage) {
			entity.mainImage = model.mainImage;
		}

		if (model.genre) {
			entity.genre = model.genre;
		}

		if (model.members) {
			entity.members = model.members;
		}

		if (model.musicBrainzId !== undefined) {
			entity.musicBrainzId = model.musicBrainzId;
		}

		if (model.name) {
			entity.name = model.name;
		}

		if (model.sites) {
			entity.sites = model.sites;
		}

		if (model.styles) {
			entity.styles = model.styles;
		}

		if (model.updatedAt) {
			entity.updatedAt = model.updatedAt;
		}

		if (model.youtubeVideoIds !== undefined) {
			entity.youtubeVideoIds = model.youtubeVideoIds;
		}

		return entity;
	}

	public createAlbumFromExternal(
		artist: ArtistEntity,
		album: ArtistExternalAlbum
	): AlbumEntityAdd {
		return {
			artist: {
				entityType: EntityTypeEnum.Artist,
				name: artist.name,
				searchParameters: this.createSearchParameters(artist.name),
				uid: artist.uid,
			},
			coverImage: null,
			entityType: EntityTypeEnum.Album,
			format: album.format,
			// The album of a band is filed under the band's genre; the styles
			// come with it for the same reason.
			genre: artist.genre,
			name: album.name.trim(),
			songs: [],
			styles: artist.styles ?? [],
			year: album.year ?? new Date(0),
		};
	}

	public createEntity(formGroup: FormGroup): ArtistEntityAdd {
		return {
			artistType: formGroup.value['artistType'] ?? DEFAULT_ARTIST_TYPE,
			country: formGroup.value['country'],
			description: formGroup.value['description'],
			entityType: EntityTypeEnum.Artist,
			formedIn: formGroup.value['formedIn'],
			genre: formGroup.value['genre'],
			headerImage: formGroup.value['headerImage'],
			imageUrl: formGroup.value['imageUrl'] || null,
			mainImage: formGroup.value['mainImage'],
			musicBrainzId: toMusicBrainzId(formGroup.value['musicBrainzId']),
			...this.toDiscogs(formGroup),
			name: (formGroup.value['name'] as string).trim(),
			sites: [],
			styles: formGroup.value['styles'],
			youtubeVideoIds: toYoutubeVideoIds(formGroup.value['youtubeVideos']),
		};
	}

	public createFormGroup(artist: ArtistEntity | undefined): FormGroup {
		return this.formBuilder.group({
			artistType: [
				artist?.artistType ?? DEFAULT_ARTIST_TYPE,
				[Validators.required],
			],
			country: [artist?.country || null],
			description: [artist?.description || null],
			formedIn: [artist?.formedIn || null, [Validators.required]],
			genre: [artist?.genre || null, [Validators.required]],
			headerImage: [artist?.headerImage || null],
			imageUrl: [artist?.imageUrl || null],
			mainImage: [artist?.mainImage || null],
			musicBrainzId: [artist?.musicBrainzId || null],
			discogsArtistId: [artist?.discogs?.artistId || null],
			// What the Discogs import wrote besides the id — kept as it is, so
			// saving the form cannot drop the photo it found.
			discogs: [artist?.discogs || null],
			name: [
				artist?.name || null,
				[Validators.required, Validators.min(3), Validators.max(30)],
			],
			styles: [artist?.styles || null, [Validators.required]],
			youtubeVideos: [
				formatYoutubeVideoList(artist?.youtubeVideoIds),
				[youtubeVideosValidator],
			],
			uid: [artist?.uid],
		});
	}

	/**
	 * The artist's Discogs block as the form leaves it: the id from its own
	 * field, everything else the import wrote kept untouched. Absent — not
	 * null — when there is neither, as the field is optional on the entity.
	 */
	private toDiscogs(formGroup: FormGroup): { discogs?: ArtistDiscogs } {
		const artistId = toDiscogsArtistId(formGroup.value['discogsArtistId']);
		const discogs = formGroup.value['discogs'] as ArtistDiscogs | null;

		return artistId || discogs ? { discogs: { ...discogs, artistId } } : {};
	}

	public updateEntity(formGroup: FormGroup): ArtistEntityUpdate {
		return {
			artistType: formGroup.value['artistType'] ?? DEFAULT_ARTIST_TYPE,
			country: formGroup.value['country'],
			description: formGroup.value['description'],
			entityType: EntityTypeEnum.Artist,
			formedIn: formGroup.value['formedIn'],
			genre: formGroup.value['genre'],
			headerImage: formGroup.value['headerImage'],
			imageUrl: formGroup.value['imageUrl'] || null,
			mainImage: formGroup.value['mainImage'],
			musicBrainzId: toMusicBrainzId(formGroup.value['musicBrainzId']),
			...this.toDiscogs(formGroup),
			name: (formGroup.value['name'] as string).trim(),
			styles: formGroup.value['styles'],
			sites: [],
			uid: formGroup.value['uid'],
			youtubeVideoIds: toYoutubeVideoIds(formGroup.value['youtubeVideos']),
		};
	}

	public updateEntityQuantity(
		entityQuantity: EntityQuantityEntity
	): EntityQuantityEntityUpdate {
		return {
			...entityQuantity,
			quantity: entityQuantity.quantity + 1,
		};
	}
}
