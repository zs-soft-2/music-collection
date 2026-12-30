import { MenuItem } from 'primeng/api';

import { FormGroup } from '@angular/forms';

import {
	CountryEnum,
	Entity,
	GenreName,
	Identifiable,
	Searchable,
	StyleName,
} from '../../../common';
import { DocumentEntity } from '../../document';
import { GenreEntity } from '../genre';
import { AlbumEntity } from '../album';

/** What kind of act the artist is; all artists are bands until set. */
export type ArtistType = 'band' | 'project' | 'formation';

export const DEFAULT_ARTIST_TYPE: ArtistType = 'band';

export const ARTIST_TYPE_OPTIONS: { labelKey: string; value: ArtistType }[] = [
	{ labelKey: 'catalog.artistType.band', value: 'band' },
	{ labelKey: 'catalog.artistType.project', value: 'project' },
	{ labelKey: 'catalog.artistType.formation', value: 'formation' },
];

/** Where an artist imported from Discogs comes from. */
export interface ArtistDiscogs {
	/** Null where the admin cleared the field the online load fills in. */
	artistId?: number | null;
	/** Photo on Discogs, for artists without an uploaded image. */
	imageUrl?: string | null;
}

export interface Artist {
	/** Missing on artists saved before the field existed: read as a band. */
	artistType?: ArtistType;
	country: CountryEnum;
	description: string;
	discogs?: ArtistDiscogs;
	genre: GenreName;
	headerImage?: DocumentEntity;
	/** Photo address entered by an admin; it takes precedence over the attached main image, and the imported Discogs photo comes last. */
	imageUrl?: string | null;
	mainImage?: DocumentEntity;
	members?: unknown[];
	/**
	 * The artist's MusicBrainz id, once loaded or typed in. Without it the
	 * online lookup searches on the name, country and styles instead.
	 */
	musicBrainzId?: string | null;
	name: string;
	sites: string[];
	/** `discogs` for artists created by the Discogs import. */
	source?: string;
	styles: StyleName[];
	/**
	 * Public YouTube videos of the artist (#138): clips, live recordings,
	 * interviews. Missing on artists saved before the field existed; read as
	 * null.
	 */
	youtubeVideoIds?: string[] | null;
}

export type ArtistEntity = Artist &
	Entity & {
		/** Null when unknown (e.g. a band created by the Discogs import). */
		formedIn: Date | null;
	};

export type ArtistEntityAdd = Omit<ArtistEntity, 'uid'>;

export type ArtistEntityUpdate = Partial<ArtistEntity> & Entity;

export type ArtistModel = Artist &
	Entity &
	Searchable & {
		formedIn?: string | null;
	};

export type ArtistModelAdd = Omit<ArtistModel, 'uid'>;

export type ArtistModelUpdate = Partial<ArtistModel> & Entity & Searchable;

export type ArtistReference = {
	name: string;
} & Identifiable;

export type ArtistFormParams = {
	countries: CountryEnum[];
	documents: DocumentEntity[];
	formGroup: FormGroup;
	/** The genres of the taxonomy an admin has not retired. */
	genres: GenreEntity[];
	isImagesTabActive: boolean;
	/** The styles the chosen genre offers, plus those already on the artist. */
	styleList: StyleName[];
};

export type ArtistDetailViewStateModel = {
	activeMenuItem: MenuItem;
	albums: AlbumEntity[];
	artist: ArtistEntity | null;
	country: CountryEnum | null;
	isLoading: boolean;
	menuItems: MenuItem[];
	selectedContent: string | null;
};

export type ArtistTableParams = {
	artists: ArtistEntity[];
	empty: string[];
	/**
	 * Whether the list is narrowed to the artists whose genre the taxonomy
	 * does not name — the ones a Discogs credit import created without one,
	 * and the few still carrying a value from the retired enum.
	 *
	 * They are worth finding because they are invisible rather than merely
	 * unfinished: the genre bundles are built per genre, so an artist outside
	 * every genre reaches no client that narrowed its catalog.
	 */
	incomplete: boolean;
	/** How many of them there are, whether or not the list is narrowed. */
	incompleteCount: number;
};

export type ArtistListParams = {
	artists: ArtistEntity[];
};
