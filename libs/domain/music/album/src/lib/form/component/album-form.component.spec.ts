import { provideGenreTesting } from '@music-collection/domain/genre/testing';
import { provideI18nTesting } from '@music-collection/core/i18n/testing';
import { TranslocoService } from '@jsverse/transloco';
import { firstValueFrom, of } from 'rxjs';

import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup, FormGroupDirective } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import {
	AlbumPermissionsService,
	AlbumStateService,
	AlbumUtilService,
	ArtistStateService,
	AuthorizationService,
	DocumentStateService,
	RoleNames,
} from '@music-collection/api';

import { AlbumUtilServiceImpl } from '../../util/service/album-util.service.impl';
import { AlbumFormComponent } from './album-form.component';
import { AlbumFormService } from './album-form.service';
import { AlbumYoutubeService } from './youtube/album-youtube.service';

describe('AlbumFormComponent', () => {
	let component: AlbumFormComponent;
	let fixture: ComponentFixture<AlbumFormComponent>;

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AlbumFormComponent],
			providers: [
				provideI18nTesting(),
				provideGenreTesting(),
				provideRouter([]),
				{
					provide: AlbumStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectEntityById$: jest.fn(() => of(undefined)),
					},
				},
				{ provide: AlbumUtilService, useClass: AlbumUtilServiceImpl },
				{
					provide: AuthorizationService,
					useValue: {
						hasPermission: jest.fn(() => false),
						hasRole: jest.fn(() => false),
					},
				},
				{
					provide: ArtistStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectSearchResult$: jest.fn(() => of([])),
					},
				},
				{
					provide: DocumentStateService,
					useValue: { selectSearchResult$: jest.fn(() => of([])) },
				},
			],
		}).compileComponents();

		fixture = TestBed.createComponent(AlbumFormComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it('should create', () => {
		expect(component).toBeTruthy();
	});

	/**
	 * AC-5 of #60: the placeholder under the cover address used to say the
	 * field is "used when no cover image is attached", which is now the
	 * opposite of what happens. The key said it too, so the key is renamed.
	 */
	it('says the entered address takes precedence over the attachment', () => {
		const transloco = TestBed.inject(TranslocoService);
		const placeholder = fixture.nativeElement
			.querySelector('input#coverImageUrl')
			?.getAttribute('placeholder');

		expect(placeholder).toBe(
			transloco.translate('ui.albumForm.url-wins-over-cover')
		);
		// A key with no translation behind it reads back as itself, which is
		// how the assertion above would otherwise pass on a missing key.
		expect(placeholder).not.toBe('ui.albumForm.url-wins-over-cover');
		expect(placeholder).toMatch(/precedence/i);
		// The sentence that lied. The old key is not named here on purpose:
		// its absence from the repository is checked by the grep in T045.
		expect(placeholder).not.toMatch(/used when no/i);
	});

	/**
	 * FR-007: the order changed, the storage did not. The attached cover
	 * keeps a control of its own in the form.
	 */
	it('still holds the attached cover', async () => {
		const params = await firstValueFrom(component.params$);

		expect(params.formGroup.contains('coverImage')).toBe(true);
	});
});

/**
 * The document picker only draws while an existing album is being edited
 * (`isImagesTabActive`), so FR-007's "still selectable" is asserted here.
 */
describe('AlbumFormComponent: editing an album that has a cover attached', () => {
	let fixture: ComponentFixture<AlbumFormComponent>;

	const album = {
		uid: 'album-1',
		name: 'Nevermind',
		coverImageUrl: 'https://a/url.jpg',
		coverImage: {
			uid: 'doc-1',
			name: 'cover',
			filePath: 'https://s/c.jpg',
		},
	};

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AlbumFormComponent],
			providers: [
				provideI18nTesting(),
				provideGenreTesting(),
				provideRouter([]),
				{
					provide: AlbumStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectEntityById$: jest.fn(() => of(album)),
					},
				},
				{ provide: AlbumUtilService, useClass: AlbumUtilServiceImpl },
				{
					provide: AuthorizationService,
					useValue: {
						hasPermission: jest.fn(() => false),
						hasRole: jest.fn(() => false),
					},
				},
				{
					provide: ArtistStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectSearchResult$: jest.fn(() => of([])),
					},
				},
				{
					provide: DocumentStateService,
					useValue: { selectSearchResult$: jest.fn(() => of([])) },
				},
			],
		}).compileComponents();

		fixture = TestBed.createComponent(AlbumFormComponent);
		fixture.detectChanges();
	});

	it('still offers the document search for the cover', () => {
		expect(
			fixture.nativeElement.querySelector('[inputId="coverImage"]')
		).not.toBeNull();
	});

	/** The attachment it already has is still the one the form holds. */
	it('keeps the attachment it was opened with', async () => {
		const params = await firstValueFrom(fixture.componentInstance.params$);

		expect(params.formGroup.value['coverImage']).toEqual(album.coverImage);
	});
});

/**
 * #80: the cover address previews through `mc-image-url-preview`. The form is
 * read from the template's own directive: `params$` builds a new form on every
 * subscription, so it would not be the one on screen.
 */
describe('AlbumFormComponent: the cover address preview', () => {
	let fixture: ComponentFixture<AlbumFormComponent>;

	const album = {
		uid: 'album-1',
		name: 'Nevermind',
		artist: { uid: 'artist-1', name: 'Nirvana' },
		format: 'lp',
		genre: 'rock',
		styles: ['grunge'],
		year: 1991,
		coverImageUrl: null,
	};

	function renderedForm(): FormGroup {
		return fixture.debugElement
			.query(By.directive(FormGroupDirective))
			.injector.get(FormGroupDirective).form;
	}

	function enterAddress(address: string): void {
		const input: HTMLInputElement = fixture.nativeElement.querySelector(
			'input#coverImageUrl'
		);

		input.value = address;
		input.dispatchEvent(new Event('input'));
		fixture.detectChanges();
	}

	function picture(): HTMLImageElement | null {
		return fixture.nativeElement.querySelector('mc-image-url-preview img');
	}

	function message(): string | undefined {
		return fixture.nativeElement
			.querySelector('mc-image-url-preview [role="status"]')
			?.textContent?.trim();
	}

	function failToLoad(): void {
		picture()?.dispatchEvent(new Event('error'));
		fixture.detectChanges();
	}

	function saveButton(): HTMLButtonElement | undefined {
		const label =
			TestBed.inject(TranslocoService).translate('ui.albumForm.save');

		return Array.from<HTMLButtonElement>(
			fixture.nativeElement.querySelectorAll('button')
		).find((button) => button.textContent?.trim() === label);
	}

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [AlbumFormComponent],
			providers: [
				provideI18nTesting(),
				provideGenreTesting(),
				provideRouter([]),
				{
					provide: AlbumStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectEntityById$: jest.fn(() => of(album)),
					},
				},
				{ provide: AlbumUtilService, useClass: AlbumUtilServiceImpl },
				{
					provide: AuthorizationService,
					useValue: {
						hasPermission: jest.fn(() => false),
						hasRole: jest.fn(() => false),
					},
				},
				{
					provide: ArtistStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectSearchResult$: jest.fn(() => of([])),
					},
				},
				{
					provide: DocumentStateService,
					useValue: { selectSearchResult$: jest.fn(() => of([])) },
				},
			],
		}).compileComponents();

		fixture = TestBed.createComponent(AlbumFormComponent);
		fixture.detectChanges();
	});

	it('AC-3: says so when it cannot load, and the form can still be saved', () => {
		enterAddress('https://a/cover.jpg');
		expect(picture()?.getAttribute('src')).toBe('https://a/cover.jpg');
		expect(message()).toBe('');
		expect(renderedForm().valid).toBe(true);
		expect(saveButton()?.disabled).toBe(false);

		failToLoad();

		expect(picture()).toBeNull();
		expect(message()).toBe(
			TestBed.inject(TranslocoService).translate(
				'ui.imageUrlPreview.could-not-load'
			)
		);
		expect(message()).not.toBe('ui.imageUrlPreview.could-not-load');
		expect(
			fixture.nativeElement.querySelector('input#coverImageUrl').value
		).toBe('https://a/cover.jpg');
		expect(renderedForm().value['coverImageUrl']).toBe(
			'https://a/cover.jpg'
		);
		expect(renderedForm().valid).toBe(true);
		expect(saveButton()?.disabled).toBe(false);
	});

	it('AC-4: a new address clears the message and shows its picture', () => {
		enterAddress('https://a/bad.jpg');
		failToLoad();

		enterAddress('https://a/good.jpg');

		expect(picture()?.getAttribute('src')).toBe('https://a/good.jpg');
		expect(message()).toBe('');
	});
});

describe('AlbumFormComponent, Spotify button (AC-6)', () => {
	function render(allowed: { role?: boolean; permission?: boolean }) {
		TestBed.configureTestingModule({
			imports: [AlbumFormComponent],
			providers: [
				provideI18nTesting(),
				provideGenreTesting(),
				provideRouter([]),
				{
					provide: AlbumStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectEntityById$: jest.fn(() => of(undefined)),
					},
				},
				{ provide: AlbumUtilService, useClass: AlbumUtilServiceImpl },
				{
					provide: AuthorizationService,
					useValue: {
						hasPermission: jest.fn(
							(name: string) =>
								!!allowed.permission &&
								name ===
									AlbumPermissionsService.updateAlbumEntity
						),
						hasRole: jest.fn(
							(name: string) =>
								!!allowed.role && name === RoleNames.ADMIN
						),
					},
				},
				{
					provide: ArtistStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectSearchResult$: jest.fn(() => of([])),
					},
				},
				{
					provide: DocumentStateService,
					useValue: { selectSearchResult$: jest.fn(() => of([])) },
				},
			],
		});

		const fixture = TestBed.createComponent(AlbumFormComponent);

		fixture.detectChanges();

		return fixture.nativeElement.querySelector(
			'.album-form-spotify-search'
		) as HTMLElement | null;
	}

	it('hides the button from a user who may not edit albums', () => {
		expect(render({})).toBeNull();
	});

	it('shows the button to an admin', () => {
		expect(render({ role: true })).not.toBeNull();
	});

	it('shows the button to a user with the album-editing permission', () => {
		expect(render({ permission: true })).not.toBeNull();
	});
});

/**
 * #138: the YouTube buttons and windows of the album form, against a stubbed
 * `AlbumYoutubeService` — the e2e run cannot stub callables, so this is where
 * the screen is proven (AC-1, AC-2, AC-3, AC-4).
 */
describe('AlbumFormComponent: YouTube search (#138)', () => {
	const album = {
		uid: 'album-1',
		name: 'Orchid',
		artist: { uid: 'artist-1', name: 'Opeth' },
		format: 'lp',
		genre: 'metal',
		styles: ['death'],
		year: 1995,
		coverImageUrl: null,
	};

	function stub(allowed = true) {
		return {
			canSearchYoutube: jest.fn(() => allowed),
			loading: signal(false),
			message: signal<{ key: string; success?: boolean } | null>(null),
			candidates: signal<unknown[]>([]),
			songs: signal<unknown[]>([]),
			ticked: signal<ReadonlySet<string>>(new Set()),
			videoLoading: signal(false),
			videoMessage: signal<string | null>(null),
			videoPickerOpen: signal(false),
			videoQuery: signal(''),
			videoRows: signal<unknown[]>([]),
			findOnYoutubeMusic: jest.fn(),
			chooseYoutubeCandidate: jest.fn(),
			candidateKey: jest.fn(
				(candidate: { title: string; channel: string }) =>
					`${candidate.channel}|${candidate.title}`
			),
			closeYoutubeCandidates: jest.fn(),
			toggleYoutubeSong: jest.fn(),
			confirmYoutubeSongs: jest.fn(),
			closeYoutubeSongs: jest.fn(),
			searchYoutubeVideos: jest.fn(),
			addYoutubeVideos: jest.fn(),
			closeVideoPicker: jest.fn(),
		};
	}

	function render(youtube: ReturnType<typeof stub>) {
		TestBed.configureTestingModule({
			imports: [AlbumFormComponent],
			providers: [
				provideI18nTesting(),
				provideGenreTesting(),
				provideRouter([]),
				{
					provide: AlbumStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectEntityById$: jest.fn(() => of(album)),
					},
				},
				{ provide: AlbumUtilService, useClass: AlbumUtilServiceImpl },
				{
					provide: AuthorizationService,
					useValue: {
						hasPermission: jest.fn(() => false),
						hasRole: jest.fn(() => false),
					},
				},
				{
					provide: ArtistStateService,
					useValue: {
						selectEntities$: jest.fn(() => of([])),
						dispatchListEntitiesAction: jest.fn(),
						selectSearchResult$: jest.fn(() => of([])),
					},
				},
				{
					provide: DocumentStateService,
					useValue: { selectSearchResult$: jest.fn(() => of([])) },
				},
			],
		});
		TestBed.overrideComponent(AlbumFormComponent, {
			add: {
				providers: [
					{ provide: AlbumYoutubeService, useValue: youtube },
				],
			},
		});

		const fixture = TestBed.createComponent(AlbumFormComponent);

		fixture.detectChanges();

		return fixture;
	}

	const button = (
		fixture: ComponentFixture<AlbumFormComponent>,
		css: string
	) =>
		fixture.nativeElement.querySelector(
			`${css} button, button${css}`
		) as HTMLButtonElement | null;
	const body = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');

	afterEach(() => TestBed.resetTestingModule());

	it('hides both YouTube buttons without the permission', () => {
		const fixture = render(stub(false));

		expect(button(fixture, '.album-form-youtube-search')).toBeNull();
		expect(button(fixture, '.album-form-youtube-videos-search')).toBeNull();
	});

	it('presses the YouTube Music search (AC-1)', () => {
		const youtube = stub();
		const fixture = render(youtube);

		button(fixture, '.album-form-youtube-search')?.click();

		expect(youtube.findOnYoutubeMusic).toHaveBeenCalled();
	});

	it('locks the YouTube Music field while a search runs, without dropping it from the form (AC-1, AC-3)', () => {
		const youtube = stub();
		const fixture = render(youtube);
		const input = () =>
			fixture.nativeElement.querySelector(
				'#youtube-music'
			) as HTMLInputElement;

		expect(input().readOnly).toBe(false);

		youtube.loading.set(true);
		fixture.detectChanges();

		expect(input().readOnly).toBe(true);
		expect(input().getAttribute('aria-busy')).toBe('true');
		expect(input().disabled).toBe(false);
		expect(
			fixture.debugElement.injector
				.get(AlbumFormService)
				.currentFormGroup()
				?.get('youtubeMusic')?.enabled
		).toBe(true);

		youtube.loading.set(false);
		fixture.detectChanges();

		expect(input().readOnly).toBe(false);
	});

	it('shows the message of the last search (AC-8)', () => {
		const youtube = stub();
		const fixture = render(youtube);

		youtube.message.set({ key: 'ui.albumForm.youtube-quota' });
		fixture.detectChanges();

		expect(
			fixture.nativeElement
				.querySelector('[data-youtube-message]')
				?.textContent?.trim()
		).toBe(
			TestBed.inject(TranslocoService).translate(
				'ui.albumForm.youtube-quota'
			)
		);
	});

	it('lists the near matches and takes the chosen one (AC-2)', () => {
		const youtube = stub();
		const fixture = render(youtube);

		const topic = {
			source: {
				kind: 'topic',
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				album: 'Orchid',
			},
			playlistId: null,
			title: 'Orchid',
			channel: 'Opeth - Topic',
			thumbnailUrl: null,
			itemCount: 7,
			url: 'https://music.youtube.com/watch?v=aaaaaaaaaaa',
			score: 0.9,
		};

		youtube.candidates.set([
			topic,
			{
				source: { kind: 'playlist', playlistId: 'OLAK5uy_a' },
				playlistId: 'OLAK5uy_a',
				title: 'Album - Orchid',
				channel: 'Opeth - Topic',
				thumbnailUrl: null,
				itemCount: 7,
				url: 'https://music.youtube.com/playlist?list=OLAK5uy_a',
				score: 0.8,
			},
		]);
		fixture.detectChanges();

		const rows = document.body.querySelectorAll('[data-youtube-candidate]');

		// A Topic-album (#146): az album sora, a csatorna, a számok száma és az első szám linkje.
		expect(rows).toHaveLength(2);
		expect(rows[0].textContent).toContain('Orchid');
		expect(rows[0].textContent).toContain('Opeth - Topic');
		expect(rows[0].querySelector('a')?.getAttribute('href')).toBe(
			'https://music.youtube.com/watch?v=aaaaaaaaaaa'
		);
		expect(rows[1].textContent).toContain('Album - Orchid');
		expect(rows[1].querySelector('a')?.getAttribute('href')).toBe(
			'https://music.youtube.com/playlist?list=OLAK5uy_a'
		);

		(rows[0].querySelector('p-button button') as HTMLButtonElement).click();

		expect(youtube.chooseYoutubeCandidate).toHaveBeenCalledWith(topic);
	});

	it('shows the song comparison and confirms it (AC-3)', () => {
		const youtube = stub();
		const fixture = render(youtube);

		youtube.songs.set([
			{
				trackUid: 't1',
				index: 1,
				name: 'In Mist She Was Standing',
				existingId: null,
				video: { id: 'aaaaaaaaaaa', title: 'In Mist She Was Standing' },
				selectable: true,
			},
			{
				trackUid: 't2',
				index: 2,
				name: 'Under the Weeping Moon',
				existingId: 'bbbbbbbbbbb',
				video: null,
				selectable: false,
			},
		]);
		youtube.ticked.set(new Set(['t1']));
		fixture.detectChanges();

		const rows = document.body.querySelectorAll('[data-youtube-song]');

		expect(rows).toHaveLength(2);
		expect(rows[1].classList).toContain('is-disabled');
		expect(body()).toContain('Already has an id');

		(
			document.body.querySelector(
				'[data-youtube-songs-confirm] button'
			) as HTMLButtonElement
		).click();

		expect(youtube.confirmYoutubeSongs).toHaveBeenCalled();
	});

	it('searches videos and hands the picked ones to the service (AC-4)', () => {
		const youtube = stub();
		const fixture = render(youtube);

		button(fixture, '.album-form-youtube-videos-search')?.click();
		expect(youtube.searchYoutubeVideos).toHaveBeenCalled();

		youtube.videoRows.set([
			{
				id: 'aaaaaaaaaaa',
				title: 'Clip',
				channel: 'Opeth',
				thumbnailUrl: null,
				durationSec: 200,
				year: 2001,
				alreadyIn: false,
			},
		]);
		youtube.videoPickerOpen.set(true);
		fixture.detectChanges();

		const picker = fixture.debugElement.query(
			By.css('mc-youtube-video-picker')
		);

		expect(document.body.querySelectorAll('[data-video-row]')).toHaveLength(
			1
		);

		picker.triggerEventHandler('confirm', ['aaaaaaaaaaa']);

		expect(youtube.addYoutubeVideos).toHaveBeenCalledWith(['aaaaaaaaaaa']);
	});
});
