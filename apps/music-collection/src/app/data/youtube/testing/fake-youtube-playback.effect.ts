import { YtPlayer } from '../youtube-iframe.types';
import { YoutubePlayerEvents } from '../youtube-playback.effect';

/** A `YtPlayer` that records what it was asked to do. */
export class FakeYtPlayer implements YtPlayer {
	public readonly calls: string[] = [];
	public playlistIndex = 0;
	public volume = 100;
	public title = '';

	public playVideoAt(index: number): void {
		this.calls.push(`playVideoAt:${index}`);
	}
	public playVideo(): void {
		this.calls.push('playVideo');
	}
	public pauseVideo(): void {
		this.calls.push('pauseVideo');
	}
	public nextVideo(): void {
		this.calls.push('nextVideo');
	}
	public previousVideo(): void {
		this.calls.push('previousVideo');
	}
	public getPlaylistIndex(): number {
		return this.playlistIndex;
	}
	public getPlayerState(): number {
		return -1;
	}
	public getCurrentTime(): number {
		return 0;
	}
	public getDuration(): number {
		return 0;
	}
	public seekTo(seconds: number): void {
		this.calls.push(`seekTo:${seconds}`);
	}
	public getVolume(): number {
		return this.volume;
	}
	public setVolume(volume: number): void {
		this.calls.push(`setVolume:${volume}`);
	}
	public getVideoData(): { video_id: string; title: string } {
		return { video_id: '', title: this.title };
	}
	public destroy(): void {
		this.calls.push('destroy');
	}
}

/**
 * Stands in for `YoutubePlaybackEffect`: `attach` keeps the callbacks, so a
 * test can play the player's part (`events.failed(150)`, `stateChanged`), and
 * resolves a `FakeYtPlayer`.
 */
export class FakeYoutubePlaybackEffect {
	public events: YoutubePlayerEvents | null = null;
	public readonly player = new FakeYtPlayer();

	public attach(
		_iframe: HTMLIFrameElement,
		events: YoutubePlayerEvents
	): Promise<YtPlayer> {
		this.events = events;

		return Promise.resolve(this.player);
	}

	public playAt(player: YtPlayer, index: number): void {
		player.playVideoAt(index);
	}

	public setPlaying(player: YtPlayer, playing: boolean): void {
		if (playing) {
			player.playVideo();
		} else {
			player.pauseVideo();
		}
	}

	public setVolume(player: YtPlayer, volumePercent: number): void {
		player.setVolume(volumePercent);
	}

	public seek(player: YtPlayer, positionMs: number): void {
		player.seekTo(positionMs / 1000, true);
	}

	public skip(player: YtPlayer, direction: 'previous' | 'next'): void {
		if (direction === 'next') {
			player.nextVideo();
		} else {
			player.previousVideo();
		}
	}
}
