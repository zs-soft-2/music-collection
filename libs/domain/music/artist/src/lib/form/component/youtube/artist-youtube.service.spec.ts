import { Subject, of, throwError } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup } from '@angular/forms';
import {
	ArtistStateService,
	AuthorizationService,
	YoutubeVideoResult,
} from '@music-collection/api';

import { ArtistFormService } from '../artist-form.service';
import { ArtistYoutubeService } from './artist-youtube.service';

const EXISTING = 'dQw4w9WgXcQ';

const video = (id: string): YoutubeVideoResult => ({
	id,
	title: id,
	channel: 'Opeth',
	thumbnailUrl: null,
	durationSec: 300,
	year: 2010,
});

function setup(
	options: { videos?: string | null; admin?: boolean; permitted?: boolean } = {}
) {
	const formGroup = new FormGroup({
		name: new FormControl('Opeth'),
		youtubeVideos: new FormControl<string | null>(options.videos ?? null),
	});
	const form = {
		currentFormGroup: jest.fn(() => formGroup),
		markFormChanged: jest.fn(),
	};
	const state = {
		searchYoutubeVideos$: jest.fn(() =>
			of({ videos: [] as YoutubeVideoResult[] })
		),
		dispatchUpdateEntityAction: jest.fn(),
	};
	const authorization = {
		hasRole: jest.fn(() => options.admin ?? false),
		hasPermission: jest.fn(() => options.permitted ?? true),
	};

	TestBed.configureTestingModule({
		providers: [
			ArtistYoutubeService,
			{ provide: ArtistFormService, useValue: form },
			{ provide: ArtistStateService, useValue: state },
			{ provide: AuthorizationService, useValue: authorization },
		],
	});
	jest.spyOn(console, 'error').mockImplementation(() => undefined);

	return {
		service: TestBed.inject(ArtistYoutubeService),
		formGroup,
		form,
		state,
		authorization,
	};
}

afterEach(() => jest.restoreAllMocks());

describe('ArtistYoutubeService (#138, AC-6, AC-7, AC-8)', () => {
	it('searches on the artist name and marks the videos the list holds', async () => {
		const { service, state } = setup({ videos: `https://youtu.be/${EXISTING}` });

		state.searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video(EXISTING), video('aaaaaaaaaaa')] })
		);
		await service.searchYoutubeVideos();

		expect(state.searchYoutubeVideos$).toHaveBeenCalledWith({ artist: 'Opeth' });
		expect(service.pickerOpen()).toBe(true);
		expect(service.query()).toBe('Opeth');
		expect(service.rows().map((row) => [row.id, row.alreadyIn])).toEqual([
			[EXISTING, true],
			['aaaaaaaaaaa', false],
		]);
	});

	it('appends the chosen videos once each, keeps what was typed, and saves nothing', () => {
		const { service, formGroup, form, state } = setup({
			videos: `https://youtu.be/${EXISTING}\nnem link`,
		});

		service.addYoutubeVideos([EXISTING, 'aaaaaaaaaaa', 'aaaaaaaaaaa']);

		expect(formGroup.value.youtubeVideos).toBe(
			`https://youtu.be/${EXISTING}\nnem link\nhttps://www.youtube.com/watch?v=aaaaaaaaaaa`
		);
		expect(form.markFormChanged).toHaveBeenCalled();
		expect(service.pickerOpen()).toBe(false);
		expect(state.dispatchUpdateEntityAction).not.toHaveBeenCalled();
	});

	it('changes nothing when every chosen video is already listed', () => {
		const { service, formGroup, form } = setup({ videos: EXISTING });

		service.addYoutubeVideos([EXISTING]);

		expect(formGroup.value.youtubeVideos).toBe(EXISTING);
		expect(form.markFormChanged).not.toHaveBeenCalled();
	});

	it.each([
		[of({ videos: [] }), 'ui.artistForm.youtube-not-found'],
		[
			throwError(() => ({ code: 'functions/resource-exhausted' })),
			'ui.artistForm.youtube-quota',
		],
		[throwError(() => new Error('down')), 'ui.artistForm.youtube-error'],
	])('tells what went wrong (%#), and the button works again', async (reply, key) => {
		const { service, state } = setup();

		state.searchYoutubeVideos$.mockReturnValue(reply as never);
		await service.searchYoutubeVideos();

		expect(service.message()).toBe(key);
		expect(service.pickerOpen()).toBe(false);
		expect(service.loading()).toBe(false);
	});

	it('starts no second search while one runs (FR-011)', async () => {
		const { service, state } = setup();
		const pending = new Subject<{ videos: YoutubeVideoResult[] }>();

		state.searchYoutubeVideos$.mockReturnValue(pending as never);

		const first = service.searchYoutubeVideos();

		await service.searchYoutubeVideos();
		expect(state.searchYoutubeVideos$).toHaveBeenCalledTimes(1);

		pending.next({ videos: [] });
		pending.complete();
		await first;
	});

	it.each([
		[{ admin: true, permitted: false }, true],
		[{ admin: false, permitted: true }, true],
		[{ admin: false, permitted: false }, false],
	])('canSearchYoutube %j → %s', (options, expected) => {
		const { service, authorization } = setup(options);

		expect(service.canSearchYoutube()).toBe(expected);

		if (!options.admin) {
			expect(authorization.hasPermission).toHaveBeenCalledWith(
				'updateArtistEntity'
			);
		}
	});
});
