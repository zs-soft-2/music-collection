import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MediaVolumeRepository } from './media-volume.repository';

const withAudio = (audio: unknown): MediaVolumeRepository => {
	const createElement = jest.fn(() => audio);
	TestBed.configureTestingModule({
		providers: [{ provide: DOCUMENT, useValue: { createElement } }],
	});
	return TestBed.inject(MediaVolumeRepository);
};

describe('MediaVolumeRepository', () => {
	it('says yes where a media element keeps the volume written to it', () => {
		expect(withAudio({ volume: 1 }).pageSetsVolume()).toBe(true);
	});

	it('says no where the volume stays full whatever is written (iPhone)', () => {
		const audio = Object.defineProperty({}, 'volume', {
			get: () => 1,
			set: () => undefined,
		});

		expect(withAudio(audio).pageSetsVolume()).toBe(false);
	});

	it('leaves the slider alone when there is no media element to ask', () => {
		const repository = withAudio(null);

		expect(repository.pageSetsVolume()).toBe(true);
	});
});
