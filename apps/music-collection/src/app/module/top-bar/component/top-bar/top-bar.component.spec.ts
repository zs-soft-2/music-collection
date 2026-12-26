import { provideI18nTesting } from '@music-collection/core/i18n/testing';
import { NgxPermissionsModule } from 'ngx-permissions';
import { BehaviorSubject, of } from 'rxjs';

import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import {
	AlbumStateService,
	AuthenticationStateService,
	AuthorizationService,
} from '@music-collection/api';

import { DemoTourService } from '../../../../data/demo-tour';
import { ExternalPlayerConsentService } from '../../../../data/external-player';
import { PlayerStore } from '../../../../shared/player';
import { TopBarComponent } from './top-bar.component';

describe('TopBarComponent', () => {
	let component: TopBarComponent;
	let fixture: ComponentFixture<TopBarComponent>;
	let isAuthenticated$: BehaviorSubject<boolean>;
	let tourAvailable: WritableSignal<boolean>;
	let startTour: jest.Mock;

	const labels = (selector: string): string[] =>
		Array.from(fixture.nativeElement.querySelectorAll(selector)).map(
			(item) => (item as HTMLElement).textContent?.trim() ?? ''
		);

	const openAccount = (): void => {
		fixture.nativeElement.querySelector('.avatar-btn').click();
		fixture.detectChanges();
	};

	/** The labels under the avatar, links and buttons alike, in order. */
	const accountLabels = (): string[] => {
		openAccount();

		return labels('.menu .menu-item');
	};

	/** The headings the menu's groups are laid out under, in order. */
	const accountSectionLabels = (): string[] => {
		openAccount();

		return labels('.menu .menu-section');
	};

	/** The labels on the sheet the hamburger opens, in order. */
	const openSheet = (): void => {
		fixture.nativeElement.querySelector('.menu-toggle').click();
		fixture.detectChanges();
	};

	const sheetLabels = (): string[] => {
		openSheet();

		return labels('.sheet .sheet-link');
	};

	beforeEach(async () => {
		isAuthenticated$ = new BehaviorSubject(false);
		tourAvailable = signal(false);
		startTour = jest.fn();

		await TestBed.configureTestingModule({
			imports: [TopBarComponent, NgxPermissionsModule.forRoot()],
			providers: [
				provideRouter([]),
				provideI18nTesting(),
				{
					// A külső lejátszók hozzájárulása a beállításokból jönne
					// (Firestore/Auth); itt elég, hogy a mini player kimarad.
					provide: ExternalPlayerConsentService,
					useValue: {
						consented: signal(false),
						allowed: signal(false),
						asking: signal(false),
						decide: jest.fn(),
					},
				},
				{
					provide: AuthenticationStateService,
					useValue: {
						dispatchLogin: jest.fn(),
						dispatchLogout: jest.fn(),
						selectAuthenticatedUser$: () => of(undefined),
						selectIsAuthenticated$: () => isAuthenticated$,
					},
				},
				{
					provide: AuthorizationService,
					useValue: { removeAll: jest.fn() },
				},
				{
					provide: DemoTourService,
					useValue: { available: tourAvailable, start: startTour },
				},
				{
					provide: AlbumStateService,
					useValue: { selectEntities$: () => of([]) },
				},
				{
					provide: PlayerStore,
					useValue: {
						stageOpen: signal(false),
						now: signal(null),
					},
				},
			],
		}).compileComponents();
	});

	beforeEach(() => {
		fixture = TestBed.createComponent(TopBarComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it('should create', () => {
		expect(component).toBeTruthy();
	});

	/**
	 * A guest is offered what there is to browse. The rest would only ever be
	 * empty for them, or asks for a collection they have not got.
	 */
	it('keeps the personal links from a guest', () => {
		expect(sheetLabels()).toEqual([
			'Home',
			'Challenges',
			'Discover',
			'Collectors',
			'Coming out',
			'Concerts',
			'Network',
		]);
	});

	/**
	 * The bar itself carries no links: the row of seven needed 1137px, and
	 * between the phone's sheet and the desktop's rail there was never that
	 * much. The sheet is the menu all the way up to where the rail begins.
	 */
	it('has no row of links on the bar', () => {
		expect(fixture.nativeElement.querySelector('.bar nav')).toBeNull();
	});

	it('offers the collector their own pages under the avatar', () => {
		isAuthenticated$.next(true);
		fixture.detectChanges();

		expect(accountLabels()).toEqual([
			'Overview',
			'My Collection',
			'Scan',
			'Shelf',
			'Wishlist',
			'Radio',
			'Daily question',
			'Map',
			'My bands',
			'My requests',
			'Profile',
			'Log out',
		]);
	});

	/**
	 * What the menu is for: nine links that used to be one undifferentiated
	 * run now sit under what the collector came to do.
	 */
	it('lays the personal pages out under their headings', () => {
		isAuthenticated$.next(true);
		fixture.detectChanges();

		expect(accountSectionLabels()).toEqual([
			'Collecting',
			'Exploring',
			'Contributing',
		]);
	});

	/**
	 * On a phone the sheet already carries these at full width, so the
	 * stylesheet leaves them out of the menu — heading and links together,
	 * which is why the group carries the class. jsdom applies no media
	 * query, hence the class, not the count.
	 */
	it('marks the pages the phone stylesheet drops from the menu', () => {
		isAuthenticated$.next(true);
		fixture.detectChanges();
		openAccount();

		expect(labels('.menu .collector .menu-item')).toEqual([
			'Overview',
			'My Collection',
			'Scan',
			'Shelf',
			'Wishlist',
			'Radio',
			'Daily question',
			'Map',
			'My bands',
			'My requests',
		]);
		// The account's own three stay: they have nowhere else to go.
		expect(labels('.menu .menu-item:not(.collector *)')).toEqual([
			'Profile',
			'Log out',
		]);
	});

	/** On a phone there is a screen to fill and no avatar to hide behind. */
	it('keeps every page one tap deep on the sheet', () => {
		isAuthenticated$.next(true);
		fixture.detectChanges();

		expect(sheetLabels()).toEqual([
			'Home',
			'Overview',
			'My Collection',
			'Scan',
			'Shelf',
			'Wishlist',
			'Challenges',
			'Radio',
			'Daily question',
			'Discover',
			'Collectors',
			'Map',
			'Coming out',
			'Concerts',
			'Network',
			'My bands',
			'My requests',
		]);
	});

	/** A guest has nothing to contribute yet, so that heading stays away. */
	it('leaves out the heading no link fell under', () => {
		openSheet();

		expect(labels('.sheet .sheet-section')).toEqual(['Exploring']);
	});

	it('leaves the walkthrough off the sheet on a page that has none', () => {
		openSheet();

		expect(fixture.nativeElement.querySelector('.sheet-tour')).toBeNull();
	});

	it('starts the page walkthrough from the sheet, and closes the sheet', () => {
		tourAvailable.set(true);
		openSheet();

		fixture.nativeElement.querySelector('.sheet-tour').click();
		fixture.detectChanges();

		expect(startTour).toHaveBeenCalledTimes(1);
		expect(fixture.nativeElement.querySelector('.sheet')).toBeNull();
	});
});
