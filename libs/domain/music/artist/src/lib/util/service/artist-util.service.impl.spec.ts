import { provideI18nTesting } from '@music-collection/core/i18n/testing';
import { TestBed } from '@angular/core/testing';

import { ArtistUtilServiceImpl } from './artist-util.service.impl';

describe('ArtistUtilServiceImpl', () => {
	let service: ArtistUtilServiceImpl;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideI18nTesting(), ArtistUtilServiceImpl],
		});
		service = TestBed.inject(ArtistUtilServiceImpl);
	});

	it('should be created', () => {
		expect(service).toBeTruthy();
	});

	/** #138: the artist's YouTube videos (AC-6). */
	describe('youtubeVideoIds', () => {
		const VALID = 'dQw4w9WgXcQ';
		const artist = {
			uid: 'ar1',
			name: 'Opeth',
			formedIn: new Date(Date.UTC(1990, 0, 1)),
			genre: 'metal',
			styles: ['death'],
		} as never;

		it('reads an artist saved before the field existed as null', () => {
			const entity = service.convertModelToEntity({
				uid: 'ar1',
				name: 'Opeth',
				formedIn: null,
			} as never);

			expect(entity.youtubeVideoIds).toBeNull();
		});

		it('fills the field one watch link per line, and empty when there is none', () => {
			expect(
				service.createFormGroup({
					...(artist as object),
					youtubeVideoIds: [VALID],
				} as never).value['youtubeVideos']
			).toBe(`https://www.youtube.com/watch?v=${VALID}`);
			expect(
				service.createFormGroup(artist).value['youtubeVideos']
			).toBeNull();
		});

		it('rejects a line that is no YouTube video, naming it', () => {
			const form = service.createFormGroup(artist);
			const control = form.controls['youtubeVideos'];

			control.setValue(`https://youtu.be/${VALID}\nnem link`);

			expect(control.errors).toEqual({ youtubeVideos: { line: 'nem link' } });

			control.setValue(`https://youtu.be/${VALID}\n\n`);

			expect(control.errors).toBeNull();
		});

		it('saves validated ids once each, or null when empty', () => {
			const form = service.createFormGroup(artist);

			form.controls['youtubeVideos'].setValue(
				`https://youtu.be/${VALID}\n${VALID}\nyoutube.com/watch?v=aaaaaaaaaaa`
			);

			expect(service.updateEntity(form).youtubeVideoIds).toEqual([
				VALID,
				'aaaaaaaaaaa',
			]);
			expect(service.createEntity(form).youtubeVideoIds).toEqual([
				VALID,
				'aaaaaaaaaaa',
			]);

			form.controls['youtubeVideos'].setValue('');

			expect(service.updateEntity(form).youtubeVideoIds).toBeNull();
		});

		it('passes the field through an update model, and leaves it out when missing', () => {
			expect(
				service.convertModelUpdateToEntityUpdate({
					uid: 'ar1',
					youtubeVideoIds: [VALID],
				} as never).youtubeVideoIds
			).toEqual([VALID]);
			expect(
				'youtubeVideoIds' in
					service.convertModelUpdateToEntityUpdate({ uid: 'ar1' } as never)
			).toBe(false);
		});
	});
});
