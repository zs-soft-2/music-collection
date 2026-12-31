import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PlayerStore } from '../../../../shared/player';
import { ProfileYoutubeMusicComponent } from './profile-youtube-music.component';

function render(subscribed = false) {
	const player = {
		youtubeMusicSubscribed: signal(subscribed),
		setYoutubeMusicSubscribed: jest.fn(),
	};

	TestBed.configureTestingModule({
		imports: [ProfileYoutubeMusicComponent],
		providers: [
			provideI18nTesting(),
			{ provide: PlayerStore, useValue: player },
		],
	});

	const fixture = TestBed.createComponent(ProfileYoutubeMusicComponent);
	fixture.detectChanges();
	const input = (fixture.nativeElement as HTMLElement).querySelector(
		'[data-testid="youtube-music-subscribed"]'
	) as HTMLInputElement;

	return { fixture, input, player };
}

describe('ProfileYoutubeMusicComponent (AC-1)', () => {
	it('alapból ki van kapcsolva', () => {
		const { input } = render();

		expect(input.checked).toBe(false);
	});

	it('a mentett előfizetést mutatja, és követi a változását', async () => {
		const { fixture, input, player } = render(true);

		expect(input.checked).toBe(true);

		player.youtubeMusicSubscribed.set(false);
		fixture.detectChanges();
		await fixture.whenStable();

		expect(input.checked).toBe(false);
	});

	it('kattintásra a store-nak adja a választ', () => {
		const { input, player } = render();

		input.click();

		expect(player.setYoutubeMusicSubscribed).toHaveBeenCalledWith(true);
	});
});
