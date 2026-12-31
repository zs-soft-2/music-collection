# Contracts: #139

No callable and no HTTP endpoint change. The contracts are the store surface that components read, the embed URLs and
the shared component. Paths are relative to `apps/music-collection/src/app/`.

## PlayerStore (additions)

| member | kind | contract |
|---|---|---|
| `youtubeMusicSubscribed` | `Signal<boolean>` | the saved setting; `false` until loaded and for a guest |
| `setYoutubeMusicSubscribed(value: boolean)` | method | saves through `UserSettingsEffect`; the signal follows the saved value |
| `playVideo(video: { videoId; artistName })` | method | consent + `controllable` gated; pauses Spotify, clears `session`, plays the one video (nocookie) |
| `playQueuedItem(key: string)` | method | the up-next list's click: puts the item with that `albumId` / `videoId` on, dropping the ones before it |
| `queueRecords` | `Signal<QueuedEntry[]>` | was `QueuedRecord[]`; album entries keep all their fields |

Unchanged signatures (AC-5): `startStation(station, label)`, `playQueue(albumIds, label)`, `playQueuedAlbum(albumId)`,
`playNextAlbum()`, `stopStation()`, `setShuffled()`.

## YoutubePlaybackStore (additions)

| member | contract |
|---|---|
| `failure()` | `{ item, code } \| null`, as the player reported it |
| `unplayable()` | true on 101/150 for a YouTube Music item |
| `videoTitle()` | the playing item's own title, or null |
| `musicLink()` (computed) | `youtubeMusicLink(selection())`, null for a public video |
| `embedAllowed()` (computed) | the external-player consent (`ExternalPlayerConsentService.allowed()`) |
| `playVideos(videoIds: string[], index: number, label: string)` | the Videók section's click: plays `videoIds[index]` on the app's one YouTube player (`uid: 'videos:<label>'`, autoplay); no queue |

## Embed URLs (`shared/youtube/youtube-embed.ts`)

| item | URL |
|---|---|
| playlist | `https://www.youtube.com/embed/videoseries?list=<id>&index=<n>&rel=0&enablejsapi=1&origin=<origin>[&autoplay=1]` |
| track | `https://www.youtube.com/embed/<id>?rel=0&enablejsapi=1&origin=<origin>[&autoplay=1]` |
| video | `https://www.youtube-nocookie.com/embed/<id>?rel=0&enablejsapi=1&origin=<origin>[&autoplay=1]` |

| item | YouTube Music link |
|---|---|
| playlist | `https://music.youtube.com/playlist?list=<id>` |
| track | `https://music.youtube.com/watch?v=<id>` |
| video | none |

Only ids that pass `isYoutubePlaylistId` / `isYoutubeVideoId` reach a URL. The dock keeps passing the URL through
`bypassSecurityTrustResourceUrl` only after that check.

## `mc-videos-section` (`shared/youtube/videos-section.component.ts`)

| input | type | notes |
|---|---|---|
| `videoIds` | `string[]` (required) | already ordered and unique; invalid ids are not rendered |
| `label` | `string` | used in the thumbnails' alt text |

Behaviour: it renders nothing for an empty list. Otherwise it shows a "Videók" heading and a thumbnail per id
(`https://i.ytimg.com/vi/<id>/mqdefault.jpg`, lazy-loaded). With `YoutubePlaybackStore.embedAllowed()` a click calls
`YoutubePlaybackStore.playVideos(videoIds, index, label)`; without consent each thumbnail links to
`youtube.com/watch?v=<id>`. It injects nothing but `YoutubePlaybackStore` (it lives in `shared/youtube/`, next to the
player it drives).

## `mc-profile-youtube-music` (`page/profile/component/profile-youtube-music/`)

It is a switch labelled "Van YouTube Music-előfizetésem", reading `PlayerStore.youtubeMusicSubscribed` and calling
`setYoutubeMusicSubscribed`. It is mounted in `profile-page.component.html` in the `playback` tab, as a
`mc-profile-section` directly after the Spotify one.

## Translations (hu / en / de)

New keys:

| key | hu |
|---|---|
| `page.profile.youtube-music` | YouTube Music |
| `page.profile.youtube-music-intro` | the section's intro |
| `page.profile.youtube-music-subscribed` | Van YouTube Music-előfizetésem |
| `ui.youtubePanel.unplayable` | Ez az album itt nem játszható. |
| `ui.youtubePanel.openInYoutubeMusic` | Megnyitás a YouTube Musicban |
| `ui.playerStation.video` | {{artist}} – videó |
| `ui.playerStation.videoBadge` | videó |
| `ui.playerStation.playNow` | Lejátszás most: {{title}} |
| `ui.youtubePanel.track` | A szám a YouTube Musicon (the picker's track item) |
| `section.videos` | Videók (the heading and the artist page's section navigation) |
| `ui.videosSection.play` | the thumbnail button's title |
| `ui.videosSection.open` | the thumbnail link's title, without consent |

The final names follow the existing key groups in the files.
