import {
	Observable,
	combineLatest,
	from,
	debounceTime,
	exhaustMap,
	filter,
	map,
	of,
	pipe,
	switchMap,
	tap,
} from 'rxjs';

import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import {
	ArtistStateService,
	DocumentCategoryEnum,
	DocumentEntity,
	MusicianStateService,
	StyleName,
} from '@music-collection/api';
import {
	BadgeImage,
	GenerateBadgeResult,
	MUSIC_COLLECTION_MINIMUM_ALBUMS,
	MusicCollectionEntity,
	MusicCollectionMembership,
	SceneLockText,
	SceneModel,
} from '@music-collection/domain/music-collection/api';
import { TextService } from '@music-collection/core/i18n';
import { GenreEffect } from '@music-collection/domain/genre';
import { MusicCollectionEffect } from '@music-collection/domain/music-collection/core';
import { tapResponse } from '@ngrx/operators';
import {
	patchState,
	signalStore,
	withComputed,
	withHooks,
	withMethods,
	withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { slugify } from '@music-collection/common/engine';

import {
	CollectionImageEffect,
	StoredImage,
} from '../../../../data/collection-image';

import {
	describeDrawError,
	describeWriteError,
} from '../music-collection-admin.errors';
import { basePoints } from '@music-collection/domain/music-collection/engine';

import { toCriteria, toDraft, toForm } from '../music-collection-admin.mapper';
import { PickerOption } from '../component/entity-picker.component';
import { LibraryImage } from '../component/image-library.component';
import {
	CollectionForm,
	CriteriaForm,
	emptyCollectionForm,
} from '../music-collection-admin.model';

/**
 * A named entity list for a picker: asked for while it is empty, sorted by
 * name, and narrowed to what the picker shows.
 */
function options$(
	select: () => Observable<{ uid: string; name: string }[]>,
	dispatchList: () => void,
	store: (options: PickerOption[]) => void
) {
	return pipe(
		switchMap(() =>
			select().pipe(
				tap((entities) => {
					if (!entities?.length) {
						dispatchList();
					}
				}),
				filter((entities) => entities?.length > 0),
				tapResponse({
					next: (entities: { uid: string; name: string }[]) =>
						store(
							entities
								.map(({ uid, name }) => ({ uid, name }))
								.sort((a, b) => a.name.localeCompare(b.name))
						),
					error: (error: unknown) => console.error(error),
				})
			)
		)
	);
}

/** The uid the other admin lists use for "not saved yet". */
const NEW_UID = '0';
/** The preview lists this many records; the rest is a count. */
const PREVIEW_SIZE = 24;
/** Keystrokes settle before the catalog is walked again. */
const PREVIEW_DEBOUNCE_MS = 250;

/** The form fields an admin may fill by uploading a picture. */
export type UploadableField = 'coverImageUrl' | 'badgeArtworkUrl';

/**
 * What the image library was opened for: one of the two picture fields, or
 * the pin itself. A field only takes the address of the picture; the pin
 * goes to the server, because the gallery is the server's to write.
 */
export type LibraryTarget = UploadableField | 'pin';

/**
 * Melyik kategóriából válogat az adott cél.
 *
 * A borító háttér, a jelvény grafikája és a pin jelvény — nem a találgatás
 * mondja meg, hanem a dokumentum, amit a feltöltés és a rajzolás egyaránt
 * ráír a fájlra. Egy mező, ami a teljes könyvtárat kínálja, használhatatlan:
 * kilencszáz pin közt senki nem talál meg egy hátteret.
 *
 * Ennek ára van: ami még nincs besorolva, az egyik ajánlatban sem jelenik
 * meg. A régi feltöltéseket a `tools/catalog/mark-*-documents.mjs`
 * scriptek iktatják be.
 */
const LIBRARY_CATEGORY: Record<LibraryTarget, DocumentCategoryEnum> = {
	coverImageUrl: DocumentCategoryEnum.Scene,
	badgeArtworkUrl: DocumentCategoryEnum.Badge,
	pin: DocumentCategoryEnum.Badge,
};

interface MusicCollectionEditState {
	/** Null while adding a new collection. */
	uid: string | null;
	isLoading: boolean;
	isSaving: boolean;
	error: string | null;
	form: CollectionForm;
	/** The slug follows the name until the admin writes one. */
	slugTouched: boolean;
	previewAlbums: MusicCollectionMembership[];
	previewTotal: number;
	/** What the rule alone would make this collection worth. */
	previewPoints: number;
	isPreviewing: boolean;
	/** The other definitions, to pick a parent from. */
	parents: PickerOption[];
	artists: PickerOption[];
	musicians: PickerOption[];
	/** Every style of the taxonomy; what the style criteria choose from. */
	styles: StyleName[];
	/** The badge already frozen onto the definition, as an `<img>` can load it. */
	badgeImageUrl: string | null;
	/** Which gallery image that is — the one marked as the current pin. */
	badgeImageUid: string | null;
	/**
	 * Every image drawn for this collection that is still on offer, oldest
	 * first. Drawing adds to it rather than replacing it, so an admin can
	 * still pick a pin out of last month's run without paying the model
	 * again; the ones withdrawn in the document admin are left out.
	 */
	badgeGallery: BadgeImage[];
	/**
	 * Which model draws the pin; empty leaves it to the gateway's bracket.
	 *
	 * It had no setting at all until now, and the bracket's own choice is
	 * the cheapest image model there is — so every pin ever drawn here came
	 * from that one, with nothing on the page saying so.
	 */
	badgeModel: string;
	/** The image models this tenant can reach, for both pickers on the page. */
	imageModels: SceneModel[];
	/** The style lock texts, so the backdrop panel can preview its prompt. */
	sceneLocks: SceneLockText[];
	isGeneratingBadge: boolean;
	isPickingBadge: boolean;
	/** Which picture is on its way to Storage, if any. */
	uploadingField: UploadableField | null;
	/**
	 * A hand-made pin on its way: it travels further than the other two —
	 * Storage, then the server, which files a document over it and takes it
	 * into the gallery — so it has its own flag rather than a form field's.
	 */
	isUploadingPin: boolean;
	/**
	 * Every picture already uploaded, newest first — what the library
	 * offers instead of a fresh upload. It is every image `document`: the
	 * pins drawn for any collection, the ones uploaded from this editor,
	 * and whatever was filed in the document admin.
	 */
	library: LibraryImage[];
	/** Which field the library is open for, if any. */
	libraryTarget: LibraryTarget | null;
}

const initialState: MusicCollectionEditState = {
	uid: null,
	isLoading: true,
	isSaving: false,
	error: null,
	form: emptyCollectionForm(),
	slugTouched: false,
	previewAlbums: [],
	previewTotal: 0,
	previewPoints: 0,
	isPreviewing: false,
	parents: [],
	artists: [],
	musicians: [],
	styles: [],
	badgeImageUrl: null,
	badgeImageUid: null,
	badgeGallery: [],
	badgeModel: '',
	imageModels: [],
	sceneLocks: [],
	isGeneratingBadge: false,
	isPickingBadge: false,
	uploadingField: null,
	isUploadingPin: false,
	library: [],
	libraryTarget: null,
};

/**
 * Admin: one collection definition. The rule is resolved against the catalog
 * while it is being written, so the admin sees what a collection would ask
 * for before anybody is measured against it.
 */
export const MusicCollectionEditStore = signalStore(
	withState(initialState),
	withComputed((store) => ({
		isNew: computed(() => store.uid() === null),
		criteria: computed(() => toCriteria(store.form().criteria)),
		/** A rule that catches everything is almost never what was meant. */
		matchesEverything: computed(
			() => !Object.keys(toCriteria(store.form().criteria)).length
		),
		/**
		 * The rule reaches fewer albums than a collection needs. A draft may
		 * still be saved that way; publishing it is what `canSave` refuses.
		 */
		tooFewAlbums: computed(
			() =>
				!store.isPreviewing() &&
				store.previewTotal() < MUSIC_COLLECTION_MINIMUM_ALBUMS
		),
		canSave: computed(
			() =>
				!!store.form().name.trim() &&
				!store.isSaving() &&
				!(
					store.form().status === 'published' &&
					!store.isPreviewing() &&
					store.previewTotal() < MUSIC_COLLECTION_MINIMUM_ALBUMS
				)
		),
		/** What the collection is worth on the most modest shelf. */
		derivedPoints: computed(() => store.previewPoints()),
	})),
	withMethods(
		(
			store,
			effect = inject(MusicCollectionEffect),
			imageEffect = inject(CollectionImageEffect),
			artistStateService = inject(ArtistStateService),
			genreEffect = inject(GenreEffect),
			musicianStateService = inject(MusicianStateService),
			router = inject(Router),
			text = inject(TextService)
		) => {
			const preview = rxMethod<CriteriaForm>(
				pipe(
					tap(() => patchState(store, { isPreviewing: true })),
					debounceTime(PREVIEW_DEBOUNCE_MS),
					switchMap((criteria) =>
						effect.preview$(toCriteria(criteria)).pipe(
							tapResponse({
								next: (resolved) =>
									patchState(store, {
										previewAlbums: resolved.albums.slice(
											0,
											PREVIEW_SIZE
										),
										previewTotal: resolved.total,
										previewPoints: basePoints(
											resolved.total
										),
										isPreviewing: false,
									}),
								error: (error) => {
									console.error(error);
									patchState(store, { isPreviewing: false });
								},
							})
						)
					)
				)
			);

			/**
			 * The gallery narrowed to what may still be picked: an image
			 * withdrawn in the document admin stays where it is, and the
			 * definition goes on pointing at it, but it is not offered.
			 */
			const offerGallery = rxMethod<BadgeImage[]>(
				pipe(
					switchMap((gallery) =>
						effect.offeredBadgeGallery$(gallery).pipe(
							tapResponse({
								next: (badgeGallery: BadgeImage[]) =>
									patchState(store, { badgeGallery }),
								error: (error: unknown) => console.error(error),
							})
						)
					)
				)
			);

			/**
			 * The library: every picture already uploaded. Asked for when it
			 * is first opened rather than on load, so a collection whose
			 * pictures are all in place never pays for the list.
			 */
			const loadLibrary = rxMethod<LibraryTarget>(
				pipe(
					switchMap((target: LibraryTarget) =>
						effect.uploadedImages$(LIBRARY_CATEGORY[target]).pipe(
							tapResponse({
								next: (documents: DocumentEntity[]) =>
									patchState(store, {
										library: documents.map(
											({ uid, name, filePath }) => ({
												uid,
												name,
												filePath,
											})
										),
									}),
								error: (error: unknown) => console.error(error),
							})
						)
					)
				)
			);

			/**
			 * A picture out of the library, taken into this collection's
			 * gallery and made its pin. Nothing travels: the file is where it
			 * was, and the document over it stays the one it always was — the
			 * gallery only comes to point at it as well.
			 */
			const adoptLibraryImage = rxMethod<LibraryImage>(
				pipe(
					filter(() => !!store.uid() && !store.isPickingBadge()),
					tap(() =>
						patchState(store, {
							isPickingBadge: true,
							error: null,
						})
					),
					exhaustMap((image) =>
						effect
							.adoptBadgeDocument$(
								store.uid() as string,
								image.uid
							)
							.pipe(
								tapResponse({
									next: (image: BadgeImage) => {
										// Ugyanaz a sorrend, amit a szerver
										// írt: ami már bent volt, marad a
										// helyén.
										const gallery = store
											.badgeGallery()
											.some(
												({ documentUid }) =>
													documentUid ===
													image.documentUid
											)
											? store.badgeGallery()
											: [...store.badgeGallery(), image];

										patchState(store, {
											badgeGallery: gallery,
											badgeImageUrl: image.filePath,
											badgeImageUid: image.documentUid,
											isPickingBadge: false,
											libraryTarget: null,
										});
										offerGallery(of(gallery));
									},
									error: (error: unknown) => {
										console.error(error);
										patchState(store, {
											isPickingBadge: false,
											error: describeWriteError(
												error,
												text.translator()
											),
										});
									},
								})
							)
					)
				)
			);

			const patchForm = (patch: Partial<CollectionForm>) => {
				const form = { ...store.form(), ...patch };

				patchState(store, { form });

				if (patch.criteria) {
					preview(of(form.criteria));
				}
			};

			const finish = () => {
				patchState(store, { isSaving: false });
				router.navigate(['/admin/music-collection']);
			};

			const fail = (error: unknown) => {
				console.error(error);
				patchState(store, {
					isSaving: false,
					error: describeWriteError(error, text.translator()),
				});
			};

			/** The frozen badge, turned into something an `<img>` can load. */
			return {
				/** `0` opens an empty editor, as the other admin lists do. */
				load: rxMethod<string>(
					pipe(
						tap(() =>
							patchState(store, {
								isLoading: true,
								error: null,
							})
						),
						switchMap((uid) =>
							(uid === NEW_UID
								? of(null)
								: effect
										.loadResolution$(uid)
										.pipe(
											map(
												(resolution) =>
													resolution?.collection ??
													null
											)
										)
							).pipe(
								tapResponse({
									next: (
										collection: MusicCollectionEntity | null
									) => {
										const form = collection
											? toForm(collection)
											: emptyCollectionForm();

										const gallery =
											collection?.badge?.gallery ?? [];

										patchState(store, {
											uid: collection?.uid ?? null,
											form,
											slugTouched: !!collection,
											isLoading: false,
											badgeImageUrl:
												collection?.badge?.image
													?.filePath ?? null,
											badgeImageUid:
												collection?.badge?.image
													?.documentUid ?? null,
											badgeGallery: gallery,
										});
										offerGallery(of(gallery));
										preview(of(form.criteria));
									},
									error: (error) => {
										console.error(error);
										patchState(store, {
											isLoading: false,
											error: describeWriteError(
												error,
												text.translator()
											),
										});
									},
								})
							)
						)
					)
				),
				loadOptions: rxMethod<void>(
					pipe(
						switchMap(() =>
							effect.listAllResolutions$().pipe(
								tapResponse({
									next: (resolutions) =>
										patchState(store, {
											parents: resolutions
												.map(({ collection }) => ({
													uid: collection.uid,
													name: collection.name,
												}))
												.sort((a, b) =>
													a.name.localeCompare(b.name)
												),
										}),
									error: (error) => console.error(error),
								})
							)
						)
					)
				),
				/**
				 * The styles the criteria may name: the taxonomy's, not a list
				 * in the code. It starts empty and fills in, so a taxonomy
				 * that cannot be read leaves the editor usable.
				 */
				loadStyles: rxMethod<void>(
					pipe(
						switchMap(() =>
							genreEffect.styles$.pipe(
								tapResponse({
									next: (styles) =>
										patchState(store, { styles }),
									error: (error) => console.error(error),
								})
							)
						)
					)
				),
				loadArtists: rxMethod<void>(
					options$(
						() => artistStateService.selectEntities$(),
						() => artistStateService.dispatchListEntitiesAction(),
						(artists) => patchState(store, { artists })
					)
				),
				/**
				 * The musicians are loaded for the credits picker only — the
				 * criteria name them, the resolver matches on the credits.
				 */
				loadMusicians: rxMethod<void>(
					options$(
						() => musicianStateService.selectEntities$(),
						() => musicianStateService.dispatchListEntitiesAction(),
						(musicians) => patchState(store, { musicians })
					)
				),
				setField: (patch: Partial<CollectionForm>) => patchForm(patch),
				setName: (name: string) =>
					patchForm(
						store.slugTouched()
							? { name }
							: { name, slug: slugify(name) }
					),
				setSlug: (slug: string) => {
					patchState(store, { slugTouched: true });
					patchForm({ slug });
				},
				setCriteria: (criteria: CriteriaForm) =>
					patchForm({ criteria }),
				/**
				 * Takes a hand-made image into Storage and writes the URL it
				 * can be loaded from into the field it was chosen for — the
				 * cover or the badge artwork. Nothing is saved here: the Save
				 * button writes the definition, as it does for every other
				 * field of the form.
				 */
				uploadImage: rxMethod<{ field: UploadableField; file: File }>(
					pipe(
						filter(() => !store.uploadingField()),
						tap(({ field }) =>
							patchState(store, {
								uploadingField: field,
								error: null,
							})
						),
						exhaustMap(({ field, file }) =>
							from(
								// Dokumentummal: a feltöltött kép így marad
								// megtalálható, és a következő collectionhöz
								// már a könyvtárból választható.
								imageEffect.storeAsDocument(
									`${store.form().slug}-${
										field === 'coverImageUrl'
											? 'cover'
											: 'badge'
									}`,
									file,
									// Amit itt töltenek fel, annak a helye
									// ebből a mezőből következik: a borító
									// háttér, a grafika jelvény. Besorolás
									// nélkül a kép a saját mezője
									// ajánlatából is kiesne.
									LIBRARY_CATEGORY[field]
								)
							).pipe(
								tapResponse({
									next: ({ url }: StoredImage) => {
										patchForm({ [field]: url });
										patchState(store, {
											uploadingField: null,
										});
									},
									error: (error: unknown) => {
										console.error(error);
										patchState(store, {
											uploadingField: null,
											error:
												error instanceof Error
													? error.message
													: describeWriteError(
															error,
															text.translator()
														),
										});
									},
								})
							)
						)
					)
				),

				/**
				 * Takes a picture the admin made and makes it the pin.
				 *
				 * It goes the same road as a drawn one from here on: the file
				 * lands in Storage, the server files a `document` over it and
				 * takes it into the gallery, and from there it is a pin like
				 * any other — pickable later, and visible in the document
				 * admin. What it does not do is wait to be chosen: an admin
				 * who uploads a picture has already chosen it.
				 *
				 * The collection must be saved first, as drawing must: the
				 * gallery lives on the stored definition.
				 */
				uploadPin: rxMethod<File>(
					pipe(
						filter(() => !!store.uid() && !store.isUploadingPin()),
						tap(() =>
							patchState(store, {
								isUploadingPin: true,
								error: null,
							})
						),
						exhaustMap((file) =>
							from(
								imageEffect.store(
									`${store.form().slug}-pin`,
									file
								)
							).pipe(
								switchMap(({ path }: StoredImage) =>
									effect.adoptBadgeImage$(
										store.uid() as string,
										path,
										file.name
									)
								),
								tapResponse({
									next: (image: BadgeImage) => {
										const gallery = [
											...store
												.badgeGallery()
												.filter(
													({ documentUid }) =>
														documentUid !==
														image.documentUid
												),
											image,
										];

										patchState(store, {
											badgeGallery: gallery,
											badgeImageUrl: image.filePath,
											badgeImageUid: image.documentUid,
											isUploadingPin: false,
										});
										// A galéria élő stream mögött áll: ha
										// a dokumentumok újra megszólalnak, a
										// betöltéskori listát írnák vissza —
										// ezért a frissel etetjük meg.
										offerGallery(of(gallery));
									},
									error: (error: unknown) => {
										console.error(error);
										patchState(store, {
											isUploadingPin: false,
											error:
												error instanceof Error
													? error.message
													: describeWriteError(
															error,
															text.translator()
														),
										});
									},
								})
							)
						)
					)
				),

				/**
				 * Opens the library for one field. The list is asked for at
				 * the same time: by the time an admin has looked at the
				 * panel, the pictures are in it.
				 */
				openLibrary(target: LibraryTarget): void {
					patchState(store, {
						libraryTarget: target,
						// A régi lista a régi célé: a jelvényekre nyitott
						// könyvtár képei egy pillanatra sem villanhatnak be
						// a háttér alatt.
						library: [],
						error: null,
					});
					loadLibrary(of(target));
				},

				closeLibrary(): void {
					patchState(store, { libraryTarget: null });
				},

				/**
				 * A picture picked out of the library.
				 *
				 * Into a field it is only an address, written like any other
				 * value of the form and saved with it. As the pin it is more
				 * than that — the gallery has to come to hold it — so that
				 * one goes to the server, and happens at once, as uploading
				 * a pin does.
				 */
				pickFromLibrary(image: LibraryImage): void {
					const target = store.libraryTarget();

					if (!target) {
						return;
					}

					if (target === 'pin') {
						adoptLibraryImage(of(image));

						return;
					}

					patchForm({ [target]: image.filePath });
					patchState(store, { libraryTarget: null });
				},

				/**
				 * Draws candidates. Each one is filed the moment it exists and
				 * joins the gallery, but none of them becomes the badge until
				 * an admin picks it — so a bad draw is never a pin, and a good
				 * one is never lost. The collection must be saved first: the
				 * server builds the prompt from what is stored, not from the
				 * form.
				 */
				generateBadge: rxMethod<void>(
					pipe(
						filter(
							() => !!store.uid() && !store.isGeneratingBadge()
						),
						tap(() =>
							patchState(store, {
								isGeneratingBadge: true,
								error: null,
							})
						),
						exhaustMap(() =>
							effect
								.generateBadge$(
									store.uid() as string,
									store.derivedPoints(),
									store.badgeModel().trim() || null
								)
								.pipe(
									tapResponse({
										next: (draw: GenerateBadgeResult) => {
											// A szerver már beírta őket a
											// galériába; itt csak a végére
											// fűzzük, hogy ne kelljen
											// újratölteni a definíciót.
											const badgeGallery = [
												...store.badgeGallery(),
												...draw.candidates,
											];

											patchState(store, {
												badgeGallery,
												isGeneratingBadge: false,
											});
											offerGallery(of(badgeGallery));
										},
										error: (error: unknown) => {
											console.error(error);
											patchState(store, {
												isGeneratingBadge: false,
												// A rajzolás hibájából a szerver
												// mondata a hasznos: az mondja
												// meg, mit felelt a modell a kép
												// helyett.
												error: describeDrawError(
													error,
													text.translator()
												).message,
											});
										},
									})
								)
						)
					)
				),

				/** Marks one image of the gallery as the collection's pin. */
				pickBadge: rxMethod<BadgeImage>(
					pipe(
						filter(() => !!store.uid() && !store.isPickingBadge()),
						tap(() =>
							patchState(store, {
								isPickingBadge: true,
								error: null,
							})
						),
						exhaustMap((image) =>
							effect
								// A kép a rajzolás óta fájl: elég megmondani,
								// melyik legyen a jelvény.
								.setBadgeImage$(
									store.uid() as string,
									image.documentUid
								)
								.pipe(
									map(() => image),
									tapResponse({
										next: (image: BadgeImage) =>
											patchState(store, {
												badgeImageUrl: image.filePath,
												badgeImageUid:
													image.documentUid,
												isPickingBadge: false,
											}),
										error: (error: unknown) => {
											console.error(error);
											patchState(store, {
												isPickingBadge: false,
												error: describeWriteError(
													error,
													text.translator()
												),
											});
										},
									})
								)
						)
					)
				),

				/**
				 * Takes the pin off. The gallery is left alone — the image
				 * stays among the ones on offer — so what changes is only
				 * which picture the badge wears: with no pin, the hand-made
				 * artwork is the badge.
				 */
				clearBadgeImage: rxMethod<void>(
					pipe(
						filter(
							() =>
								!!store.uid() &&
								!!store.badgeImageUid() &&
								!store.isPickingBadge()
						),
						tap(() =>
							patchState(store, {
								isPickingBadge: true,
								error: null,
							})
						),
						exhaustMap(() =>
							effect
								.setBadgeImage$(store.uid() as string, null)
								.pipe(
									tapResponse({
										next: () =>
											patchState(store, {
												badgeImageUrl: null,
												badgeImageUid: null,
												isPickingBadge: false,
											}),
										error: (error: unknown) => {
											console.error(error);
											patchState(store, {
												isPickingBadge: false,
												error: describeWriteError(
													error,
													text.translator()
												),
											});
										},
									})
								)
						)
					)
				),

				save: rxMethod<void>(
					pipe(
						tap(() =>
							patchState(store, { isSaving: true, error: null })
						),
						exhaustMap(() => {
							const uid = store.uid();
							const draft = toDraft(store.form());

							return (
								uid
									? effect.update$(uid, draft)
									: effect.create$(draft)
							).pipe(tapResponse({ next: finish, error: fail }));
						})
					)
				),

				/** Which model draws the pin; empty is the gateway's choice. */
				setBadgeModel(model: string): void {
					patchState(store, { badgeModel: model });
				},

				/**
				 * The picture a backdrop draw produced, taken as the
				 * collection's artwork. It is already in Storage with a
				 * document over it by the time it gets here, so this only
				 * points the form at it.
				 */
				useAsCover(url: string): void {
					patchForm({ coverImageUrl: url });
				},

				/**
				 * The image models this tenant can reach, and the lock texts
				 * the backdrop panel previews with.
				 *
				 * Asked for once, here, and handed to both panels: the call
				 * draws nothing, but two of them would still be two.
				 */
				loadImageSetup: rxMethod<void>(
					pipe(
						switchMap(() =>
							effect.loadProbeSetup$().pipe(
								tapResponse({
									next: (setup) =>
										patchState(store, {
											imageModels: setup.models,
											sceneLocks: setup.locks,
										}),
									error: (error: unknown) =>
										// Not shown: without it both
										// pickers fall back to the
										// gateway's own choice, which is
										// what they did before any of this
										// existed.
										console.error(
											'Image models unavailable',
											error
										),
								})
							)
						)
					)
				),
			};
		}
	),
	withHooks({
		onInit(store) {
			store.loadOptions(of(undefined));
			store.loadArtists(of(undefined));
			store.loadMusicians(of(undefined));
			store.loadStyles(of(undefined));
			store.loadImageSetup(of(undefined));
		},
	})
);
