/** The parts of the YouTube IFrame Player API this app uses. */
export interface YtPlayer {
	playVideoAt(index: number): void;
	playVideo(): void;
	pauseVideo(): void;
	nextVideo(): void;
	previousVideo(): void;
	getPlaylistIndex(): number;
	getPlayerState(): number;
	/** Seconds. */
	getCurrentTime(): number;
	/** Seconds; 0 until known. */
	getDuration(): number;
	seekTo(seconds: number, allowSeekAhead: boolean): void;
	/** 0–100. */
	getVolume(): number;
	/** The loaded item's own id and title; the title is '' until known. */
	getVideoData(): { video_id: string; title: string };
	/** 0–100. */
	setVolume(volume: number): void;
	destroy(): void;
}

export interface YtPlayerEvent {
	target: YtPlayer;
	data: number;
}

export interface YtPlayerOptions {
	events?: {
		onReady?: (event: YtPlayerEvent) => void;
		onStateChange?: (event: YtPlayerEvent) => void;
		/**
		 * The item cannot be played: 2 bad id, 5 HTML5 error, 100 removed,
		 * 101/150 the owner does not allow embedding.
		 */
		onError?: (event: YtPlayerEvent) => void;
	};
}

export type YtWindow = Window & {
	YT?: {
		Player: new (
			element: HTMLIFrameElement,
			options: YtPlayerOptions
		) => YtPlayer;
	};
	onYouTubeIframeAPIReady?: () => void;
};

/** YT.PlayerState.PLAYING */
export const YT_PLAYING = 1;
/** YT.PlayerState.ENDED — the video, or the whole playlist, ran out. */
export const YT_ENDED = 0;
