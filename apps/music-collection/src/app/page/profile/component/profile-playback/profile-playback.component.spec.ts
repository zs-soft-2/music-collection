import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PlayerStore } from '../../../../shared/player';
import { ProfilePlaybackComponent } from './profile-playback.component';

function render(subscribed: boolean) {
	const youtubeMusicSubscribed = signal(subscribed);

	TestBed.configureTestingModule({
		imports: [ProfilePlaybackComponent],
		providers: [
			provideI18nTesting(),
			{
				provide: PlayerStore,
				useValue: {
					youtubeMusicSubscribed,
					overrides: signal({}),
					updateSettingsFor: jest.fn(),
					resetSettingsFor: jest.fn(),
				},
			},
		],
	});

	const fixture = TestBed.createComponent(ProfilePlaybackComponent);
	fixture.detectChanges();

	const sourceLabels = () =>
		[
			...(fixture.nativeElement as HTMLElement).querySelectorAll(
				'.context:first-child fieldset:first-of-type button'
			),
		].map((button) => button.textContent?.trim());

	return { fixture, sourceLabels, youtubeMusicSubscribed };
}

describe('ProfilePlaybackComponent, the sources offered (#139 AC-3)', () => {
	it('offers no YouTube to a non-subscriber', () => {
		const { sourceLabels } = render(false);

		expect(sourceLabels()).not.toContain('YouTube Music');
		expect(sourceLabels()).toHaveLength(2);
	});

	it('offers YouTube Music to a subscriber, as soon as they say so', async () => {
		const { fixture, sourceLabels, youtubeMusicSubscribed } = render(false);

		youtubeMusicSubscribed.set(true);
		fixture.detectChanges();
		await fixture.whenStable();

		expect(sourceLabels()).toContain('YouTube Music');
		expect(sourceLabels()).toHaveLength(3);
	});
});
