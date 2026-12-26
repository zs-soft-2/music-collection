import { DOCUMENT, Injectable, inject } from '@angular/core';

/**
 * Whether this page can set the volume of what it plays. iPhone and iPad
 * leave that to the device's own buttons: a media element there keeps
 * reporting full volume whatever a page writes to it, and the Spotify and
 * YouTube players in the page are such elements underneath.
 */
@Injectable({ providedIn: 'root' })
export class MediaVolumeRepository {
	private readonly document = inject(DOCUMENT);
	private settable: boolean | null = null;

	public pageSetsVolume(): boolean {
		this.settable ??= this.probe();
		return this.settable;
	}

	private probe(): boolean {
		try {
			const audio = this.document.createElement('audio');
			audio.volume = 0.5;
			return audio.volume === 0.5;
		} catch {
			// No media element to ask: leave the slider as it was.
			return true;
		}
	}
}
