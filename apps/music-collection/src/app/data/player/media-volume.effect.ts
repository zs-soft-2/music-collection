import { Injectable, inject } from '@angular/core';

import { MediaVolumeRepository } from './media-volume.repository';

/** What the player may know about the volume of this device. */
@Injectable({ providedIn: 'root' })
export class MediaVolumeEffect {
	private readonly repository = inject(MediaVolumeRepository);

	/** False where only the device's own buttons change the volume. */
	public pageSetsVolume(): boolean {
		return this.repository.pageSetsVolume();
	}
}
