# Data model: #146

No stored field changes in this bug. The Firestore model is the one of #138. The track's YouTube Music id moves to
`youtubeMusicVideoId` in #145, and `album-apply` writes `youtubeVideoId` until then.

## In-flight shapes (server)

| Shape                | Fields                                                                      | Rule                                                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TopicChannel`       | `id`, `title`                                                               | `title` normalized equals `<artist> - Topic`; at most 2 read                                                                                              |
| `TopicTrack`         | `videoId`, `title` (from `videos.list`), `artists[]`, `album`, `durationMs` | built only when the description has the art-track blocks (`Provided to YouTube by …` / `<title> · <artist>…` / `<album>`); otherwise the video is dropped |
| `TopicAlbum`         | `channelId`, `channel`, `album`, `tracks: TopicTrack[]`                     | the tracks grouped by album line within one channel; scored with `scoreAlbumCandidate` (title, artist, track count)                                       |
| `YoutubeAlbumSource` | see the contract                                                            | `topic` or `playlist`                                                                                                                                     |

## Measurement record (AC-1, AC-3)

Kept on the issue and in `verification-notes.md`. Per album: artist, title, before (today's answer status), after (the
new status, the tracks found, the songs paired), units spent.
