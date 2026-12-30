/**
 * A YouTube Data API mért válaszai (#146, 2026-12-30, dev kulcs): a Xentrix
 * Topic-csatornájának keresése, az „Allied with the Enemy” keresése a
 * csatornán belül, és a talált videók részletei. A válaszok rövidítve vannak
 * (csak a használt mezők), de az értékek a mértek. Nem kerül a deploy-ba
 * (`tsconfig.app.json` exclude).
 */

/** search type=channel q="Xentrix - Topic" maxResults=5 (100 egység) */
export const xentrixTopicChannels = {
	items: [
		{
			id: {
				kind: 'youtube#channel',
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Xentrix - Topic',
				channelTitle: 'Xentrix - Topic',
				thumbnails: {
					default: {
						url: 'https://yt3.ggpht.com/mluUJCB7MwwULZpvNuR44HX7-C-76wCJ4yF-1xzdbEz0TyjhU8TNI0Cgx19Yk18ADMhUuUvs=s88-c-k-c0xffffffff-no-rj-mo',
					},
					high: {
						url: 'https://yt3.ggpht.com/mluUJCB7MwwULZpvNuR44HX7-C-76wCJ4yF-1xzdbEz0TyjhU8TNI0Cgx19Yk18ADMhUuUvs=s800-c-k-c0xffffffff-no-rj-mo',
					},
				},
			},
		},
		{
			id: {
				kind: 'youtube#channel',
				channelId: 'UCZR138nxEwNUwTICempwWOA',
			},
			snippet: {
				channelId: 'UCZR138nxEwNUwTICempwWOA',
				title: 'Xentrix - Topic',
				channelTitle: 'Xentrix - Topic',
				thumbnails: {
					default: {
						url: 'https://yt3.ggpht.com/951-6pjdnNHzCSFGU-8xDvnKSg6g6WULnkAUCv36RV1mO0jzTSA-h3lyU09jakVmckgVPGhfEi4=s88-c-k-c0xffffffff-no-rj-mo',
					},
					high: {
						url: 'https://yt3.ggpht.com/951-6pjdnNHzCSFGU-8xDvnKSg6g6WULnkAUCv36RV1mO0jzTSA-h3lyU09jakVmckgVPGhfEi4=s800-c-k-c0xffffffff-no-rj-mo',
					},
				},
			},
		},
		{
			id: {
				kind: 'youtube#channel',
				channelId: 'UCtErtWp3mgRuUrnkgtHSsJQ',
			},
			snippet: {
				channelId: 'UCtErtWp3mgRuUrnkgtHSsJQ',
				title: 'Xentrix',
				channelTitle: 'Xentrix',
				thumbnails: {
					default: {
						url: 'https://yt3.ggpht.com/a8NDHfa7MqeTrjEVqL8aVHhJkMmeSbEGd6pKg0vkLvNawMPFWA3hkFn4cXeDZqosKrbeOMXI=s88-c-k-c0xffffffff-no-rj-mo',
					},
					high: {
						url: 'https://yt3.ggpht.com/a8NDHfa7MqeTrjEVqL8aVHhJkMmeSbEGd6pKg0vkLvNawMPFWA3hkFn4cXeDZqosKrbeOMXI=s800-c-k-c0xffffffff-no-rj-mo',
					},
				},
			},
		},
		{
			id: {
				kind: 'youtube#channel',
				channelId: 'UCEDjsiAPfNaksvnPqqX2Qig',
			},
			snippet: {
				channelId: 'UCEDjsiAPfNaksvnPqqX2Qig',
				title: 'DJ Xentrix - Topic',
				channelTitle: 'DJ Xentrix - Topic',
				thumbnails: {
					default: {
						url: 'https://yt3.ggpht.com/a8TxdDrzSQAIdEfovdBnWu9DQf-jn9bbJ59Qxek9GQnGSzVSYBooHh2tlrXntXGnIm5JdP6wHvw=s88-c-k-c0xffffffff-no-rj-mo',
					},
					high: {
						url: 'https://yt3.ggpht.com/a8TxdDrzSQAIdEfovdBnWu9DQf-jn9bbJ59Qxek9GQnGSzVSYBooHh2tlrXntXGnIm5JdP6wHvw=s800-c-k-c0xffffffff-no-rj-mo',
					},
				},
			},
		},
		{
			id: {
				kind: 'youtube#channel',
				channelId: 'UC73jWDvVRK-asbyZYRQrJ2w',
			},
			snippet: {
				channelId: 'UC73jWDvVRK-asbyZYRQrJ2w',
				title: 'Xentrix & Miss Nat-H-Lee - Topic',
				channelTitle: 'Xentrix & Miss Nat-H-Lee - Topic',
				thumbnails: {
					default: {
						url: 'https://yt3.ggpht.com/0zv1hKrcauGxm58o5Bu-gcrrk4JqFxIlnb12IsOgm_v-4PzAzhm3yKGwjo1z1rVsQfsJKR2ETw=s88-c-k-c0xffffffff-no-rj-mo',
					},
					high: {
						url: 'https://yt3.ggpht.com/0zv1hKrcauGxm58o5Bu-gcrrk4JqFxIlnb12IsOgm_v-4PzAzhm3yKGwjo1z1rVsQfsJKR2ETw=s800-c-k-c0xffffffff-no-rj-mo',
					},
				},
			},
		},
	],
};

/** search type=video channelId=UCNyfN_GOddzaxl50rXt14Yw q="Allied with the Enemy" maxResults=50 (100 egység; nincs nextPageToken) */
export const xentrixAlliedSearch = {
	items: [
		{
			id: {
				kind: 'youtube#video',
				videoId: '1DqYtjsVoUE',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Allied with the Enemy',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-07-30T10:02:06Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'm0NZG4wWo2M',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'On Burned Remains',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:01:37Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: '5xXV8jGhgwQ',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'We Drink the Same Poison',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:59Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'wZZxZmjdJek',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'The Dark Eternal',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:17Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'a7-x_2HoEuA',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Nil by Mouth',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-09-29T10:04:43Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'zgunFHP0wwo',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Killer Unknown',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:02:06Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'mgzwGFI8ifA',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'No Bridges Left to Burn',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:02:50Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'gH9-OUpRTS0',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Dark Enemy',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:39Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'Vtvr9pEdmH8',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Balance of Power',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:40Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'xZJNXGLZJ9M',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Where the Madness Lies',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:47Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'IAIVEYzGS_o',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Bury the Pain',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2019-06-06T10:02:32Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'zCl4zquzivE',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Reckless With A Smile',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-10-26T10:05:52Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: '4PyB9OxHw4s',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Snake in Waiting',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:09Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'dRPFAqUBRqY',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'For Whose Advantage?',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:39Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: '8PpzDpMrw6s',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Crimes',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:20:42Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: '2yYDdqO7A7k',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Rip Saw',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:04:01Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: '7MOkFL0Gnmc',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Doomsday Hook',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:02Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'NEWEF3Rec7g',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: '13 Years',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2025-02-28T18:26:54Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'ra_4qlLiP14',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'The Human Condition',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:40Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'vLNcHV5yURo',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Spit Coin',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-11-10T10:03:55Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'Sz4u5nGwB9g',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Questions',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:24:14Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'aQoSHwsY4d8',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'The Order of Chaos',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:41Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'NeszDRtlFBk',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Behind The Walls Of Treachery',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-11-10T10:02:00Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'YkGOnBlj_D8',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Everybody Loves You When You&#39;re Dead',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-11-10T10:09:53Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'JujSQzaC4Lc',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'No Compromise',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:24:16Z',
			},
		},
		{
			id: {
				kind: 'youtube#video',
				videoId: 'kP0Ksn22Vdw',
			},
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Ghost Busters',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:40Z',
			},
		},
	],
};

/** videos.list part=snippet,contentDetails,status a fenti 26 azonosítóra (1 egység) */
export const xentrixAlliedVideos = {
	items: [
		{
			id: '1DqYtjsVoUE',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Allied with the Enemy',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-07-30T10:02:06Z',
				description:
					'Provided to YouTube by Listenable records\n\nAllied with the Enemy · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-07-31\n\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Jay Walsh\nComposer: Christopher Shires\nLyricist: Kristian Havard\nLyricist: Dennis Gasser\nLyricist: Jay Walsh\nLyricist: Christopher Shires\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/1DqYtjsVoUE/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/1DqYtjsVoUE/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT3M13S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'm0NZG4wWo2M',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'On Burned Remains',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:01:37Z',
				description:
					'Provided to YouTube by Listenable records\n\nOn Burned Remains · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/m0NZG4wWo2M/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/m0NZG4wWo2M/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT5M9S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: '5xXV8jGhgwQ',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'We Drink the Same Poison',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:59Z',
				description:
					'Provided to YouTube by Listenable records\n\nWe Drink the Same Poison · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/5xXV8jGhgwQ/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/5xXV8jGhgwQ/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M40S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'wZZxZmjdJek',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'The Dark Eternal',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:17Z',
				description:
					'Provided to YouTube by Listenable records\n\nThe Dark Eternal · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/wZZxZmjdJek/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/wZZxZmjdJek/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT5M58S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'a7-x_2HoEuA',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Nil by Mouth',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-09-29T10:04:43Z',
				description:
					'Provided to YouTube by Listenable records\n\nNil by Mouth · Xentrix\n\nNil by Mouth\n\n℗ Xentrix\n\nReleased on: 2026-09-30\n\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Jay Walsh\nComposer: Christopher Shires\nLyricist: Kristian Havard\nLyricist: Dennis Gasser\nLyricist: Jay Walsh\nLyricist: Christopher Shires\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/a7-x_2HoEuA/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/a7-x_2HoEuA/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M5S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'zgunFHP0wwo',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Killer Unknown',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:02:06Z',
				description:
					'Provided to YouTube by Listenable records\n\nKiller Unknown · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Christopher Shires\nComposer: Kristian Havard\nComposer: Dennis Gasser\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/zgunFHP0wwo/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/zgunFHP0wwo/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M35S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'mgzwGFI8ifA',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'No Bridges Left to Burn',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:02:50Z',
				description:
					'Provided to YouTube by Listenable records\n\nNo Bridges Left to Burn · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/mgzwGFI8ifA/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/mgzwGFI8ifA/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M48S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'gH9-OUpRTS0',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Dark Enemy',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:39Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nDark Enemy · Xentrix\n\nShattered Existence\n\n℗ 1989 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nBacking Vocals: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBacking Vocals: Kristian Havard\nBass Guitar: Paul MacKenzie\nBacking Vocals: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/gH9-OUpRTS0/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/gH9-OUpRTS0/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M15S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'Vtvr9pEdmH8',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Balance of Power',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:40Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nBalance of Power · Xentrix\n\nShattered Existence\n\n℗ 1989 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nBacking Vocals: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBacking Vocals: Kristian Havard\nBass Guitar: Paul MacKenzie\nBacking Vocals: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/Vtvr9pEdmH8/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/Vtvr9pEdmH8/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT5M18S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'xZJNXGLZJ9M',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Where the Madness Lies',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:47Z',
				description:
					'Provided to YouTube by Listenable records\n\nWhere the Madness Lies · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/xZJNXGLZJ9M/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/xZJNXGLZJ9M/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT2M20S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'IAIVEYzGS_o',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Bury the Pain',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2019-06-06T10:02:32Z',
				description:
					'Provided to YouTube by Listenable records\n\nBury the Pain · Xentrix\n\nBury the Pain\n\n℗ Listenable Records\n\nReleased on: 2019-06-07\n\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Chris Shires\nComposer: Dennis Gasser\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/IAIVEYzGS_o/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/IAIVEYzGS_o/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT6M37S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'zCl4zquzivE',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Reckless With A Smile',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-10-26T10:05:52Z',
				description:
					'Provided to YouTube by Listenable records\n\nReckless With A Smile · Xentrix\n\nReckless With A Smile\n\n℗ XENTRIX\n\nReleased on: 2022-10-27\n\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Jay Walsh\nComposer: Christopher Shires\nLyricist: Kristian Havard\nLyricist: Dennis Gasser\nLyricist: Jay Walsh\nLyricist: Christopher Shires\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/zCl4zquzivE/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/zCl4zquzivE/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M10S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: '4PyB9OxHw4s',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Snake in Waiting',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:09Z',
				description:
					'Provided to YouTube by Listenable records\n\nSnake in Waiting · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/4PyB9OxHw4s/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/4PyB9OxHw4s/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M35S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'dRPFAqUBRqY',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'For Whose Advantage?',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:39Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nFor Whose Advantage? · Xentrix\n\nFor Whose Advantage?\n\n℗ 1990 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBass Guitar: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/dRPFAqUBRqY/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/dRPFAqUBRqY/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT6M22S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: '8PpzDpMrw6s',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Crimes',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:20:42Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nCrimes · Xentrix\n\nShattered Existence\n\n℗ 1989 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nBacking Vocals: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBacking Vocals: Kristian Havard\nBass Guitar: Paul MacKenzie\nBacking Vocals: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/8PpzDpMrw6s/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/8PpzDpMrw6s/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT5M42S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: '2yYDdqO7A7k',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Rip Saw',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:04:01Z',
				description:
					'Provided to YouTube by Listenable records\n\nRip Saw · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/2yYDdqO7A7k/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/2yYDdqO7A7k/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT6M5S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: '7MOkFL0Gnmc',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Doomsday Hook',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2026-10-29T10:03:02Z',
				description:
					'Provided to YouTube by Listenable records\n\nDoomsday Hook · Xentrix\n\nAllied with the Enemy\n\n℗ Xentrix\n\nReleased on: 2026-10-30\n\nMusician: Kristian Havard\nComposer: Jay Walsh\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Christopher Shires\nLyricist: Jay Walsh\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/7MOkFL0Gnmc/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/7MOkFL0Gnmc/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT3M41S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'NEWEF3Rec7g',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: '13 Years',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2025-02-28T18:26:54Z',
				description:
					'Provided to YouTube by Revolver Records\n\n13 Years · Xentrix\n\nScourge\n\n℗ 1996 Revolver Music Ltd.\n\nReleased on: 1996-07-07\n\nMain  Artist: Xentrix\nComposer: Kristian Harvard\nComposer: Dennis Gasser\nComposer: Simon Gordon\nComposer: Andy Rudd\nComposer: Paul Mackenzie\nLyricist: Kristian Harvard\nLyricist: Dennis Gasser\nLyricist: Simon Gordon\nLyricist: Andy Rudd\nLyricist: Paul Mackenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/NEWEF3Rec7g/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/NEWEF3Rec7g/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT6M3S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'ra_4qlLiP14',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'The Human Condition',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:40Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nThe Human Condition · Xentrix\n\nFor Whose Advantage?\n\n℗ 1990 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBass Guitar: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/ra_4qlLiP14/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/ra_4qlLiP14/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT3M38S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'vLNcHV5yURo',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Spit Coin',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-11-10T10:03:55Z',
				description:
					'Provided to YouTube by Listenable records\n\nSpit Coin · Xentrix\n\nSeven Words\n\n℗ XENTRIX\n\nReleased on: 2022-11-04\n\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Jay Walsh\nComposer: Christopher Shires\nLyricist: Kristian Havard\nLyricist: Dennis Gasser\nLyricist: Jay Walsh\nLyricist: Christopher Shires\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/vLNcHV5yURo/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/vLNcHV5yURo/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M12S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'Sz4u5nGwB9g',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Questions',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:24:14Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nQuestions · Xentrix\n\nFor Whose Advantage?\n\n℗ 1990 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBass Guitar: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/Sz4u5nGwB9g/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/Sz4u5nGwB9g/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT5M10S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'aQoSHwsY4d8',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'The Order of Chaos',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:41Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nThe Order of Chaos · Xentrix\n\nKin\n\n℗ 1992 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nLead Guitar: Kristian Havard\nProducer: Mark Flannery\nBass Guitar: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/aQoSHwsY4d8/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/aQoSHwsY4d8/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT4M41S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'NeszDRtlFBk',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Behind The Walls Of Treachery',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-11-10T10:02:00Z',
				description:
					'Provided to YouTube by Listenable records\n\nBehind The Walls Of Treachery · Xentrix\n\nSeven Words\n\n℗ XENTRIX\n\nReleased on: 2022-11-04\n\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Jay Walsh\nComposer: Christopher Shires\nLyricist: Kristian Havard\nLyricist: Dennis Gasser\nLyricist: Jay Walsh\nLyricist: Christopher Shires\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/NeszDRtlFBk/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/NeszDRtlFBk/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT6M5S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'YkGOnBlj_D8',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: "Everybody Loves You When You're Dead",
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2022-11-10T10:09:53Z',
				description:
					"Provided to YouTube by Listenable records\n\nEverybody Loves You When You're Dead · Xentrix\n\nSeven Words\n\n℗ XENTRIX\n\nReleased on: 2022-11-04\n\nComposer: Kristian Havard\nComposer: Dennis Gasser\nComposer: Jay Walsh\nComposer: Christopher Shires\nLyricist: Kristian Havard\nLyricist: Dennis Gasser\nLyricist: Jay Walsh\nLyricist: Christopher Shires\n\nAuto-generated by YouTube.",
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/YkGOnBlj_D8/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/YkGOnBlj_D8/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT5M10S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'JujSQzaC4Lc',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'No Compromise',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:24:16Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nNo Compromise · Xentrix\n\nShattered Existence\n\n℗ 1989 The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nBacking Vocals: Dennis Gasser\nEngineer, Producer: John Cuniberti\nLead Guitar: Kristian Havard\nBacking Vocals: Kristian Havard\nBass Guitar: Paul MacKenzie\nBacking Vocals: Paul MacKenzie\nWriter: Chris Astley\nWriter: Dennis Gasser\nWriter: Kristian Havard\nWriter: Paul MacKenzie\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/JujSQzaC4Lc/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/JujSQzaC4Lc/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT3M7S',
			},
			status: {
				embeddable: true,
			},
		},
		{
			id: 'kP0Ksn22Vdw',
			snippet: {
				channelId: 'UCNyfN_GOddzaxl50rXt14Yw',
				title: 'Ghost Busters',
				channelTitle: 'Xentrix - Topic',
				publishedAt: '2017-12-14T10:27:40Z',
				description:
					'Provided to YouTube by Rhino Atlantic\n\nGhost Busters · Xentrix\n\nGhost Busters\n\n℗ 1990 BBC Enterprises Ltd/The All Blacks B.V.\n\nRhythm Guitar: Chris Astley\nVocals: Chris Astley\nDrums: Dennis Gasser\nLead Guitar: Kristian Havard\nBass Guitar: Paul MacKenzie\nEngineer, Producer: Tony Wilson\nWriter: Ray Parker Jr.\n\nAuto-generated by YouTube.',
				thumbnails: {
					default: {
						url: 'https://i.ytimg.com/vi/kP0Ksn22Vdw/default.jpg',
					},
					high: {
						url: 'https://i.ytimg.com/vi/kP0Ksn22Vdw/hqdefault.jpg',
					},
				},
			},
			contentDetails: {
				duration: 'PT2M49S',
			},
			status: {
				embeddable: true,
			},
		},
	],
};
