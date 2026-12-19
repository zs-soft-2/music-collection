import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * A napi kérdés sávja a felső sáv alá ragad. Ami egy lapon ugyanoda ragadna
 * (`top: var(--mc-app-bar-height)`), annak a tetejét a sáv eltakarja — ezért
 * a lapok ragadós elemei a `--mc-sticky-top` változóhoz igazodnak, amiben a
 * sáv magassága is benne van (#124, #126).
 *
 * Ez a teszt a forrást olvassa: azt fogja meg, ha egy új lap megint a felső
 * sáv magasságához igazít valamit.
 */

const APP_ROOT = join(__dirname, '../../..');

/** Ezek szándékosan a felső sávhoz igazodnak, nem a napi kérdés sávja alá. */
const ALLOWED: Record<string, string> = {
	'app/shared/daily-question/daily-question-banner.component.ts':
		'maga a sáv: ő áll a felső sáv alatt',
	'app/module/side-rail/side-rail.component.ts':
		'a navigáció nyitva a sáv fölött áll, el is takarja',
	'app/module/top-bar/component/top-bar/top-bar.component.scss':
		'a felső sáv lenyíló lapja, a sáv fölött',
	'app/shared/backdrop/cover-backdrop.component.ts':
		'háttérkép a tartalom mögött, nincs mit eltakarni rajta',
};

/** Elhelyező tulajdonság, aminek az értékében a felső sáv magassága áll. */
const PLACED_BY_APP_BAR =
	/(?:^|[\s;{])(?:top|inset|inset-block-start|scroll-margin-top|scroll-padding-top)\s*:[^;{}]*--mc-app-bar-height/;

function sources(directory: string): string[] {
	return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
		const path = join(directory, entry.name);

		if (entry.isDirectory()) {
			return sources(path);
		}

		return /\.(scss|css|ts|html)$/.test(entry.name) &&
			!entry.name.endsWith('.spec.ts')
			? [path]
			: [];
	});
}

function offenders(): string[] {
	return sources(APP_ROOT)
		.filter((path) => PLACED_BY_APP_BAR.test(readFileSync(path, 'utf8')))
		.map((path) => relative(APP_ROOT, path).split('\\').join('/'))
		.sort();
}

describe('a ragadós elemek helye', () => {
	it('a felső sáv magasságához csak az igazodik, aminek oka van rá', () => {
		expect(offenders()).toEqual(Object.keys(ALLOWED).sort());
	});

	it('a közös változó a felső sáv és a napi kérdés sávja együtt', () => {
		const styles = readFileSync(join(APP_ROOT, 'styles.scss'), 'utf8');
		const declared = /--mc-sticky-top:\s*calc\(([^;]*)\);/.exec(styles);

		expect(declared?.[1].replace(/\s+/g, ' ').trim()).toBe(
			'var(--mc-app-bar-height) + var(--mc-banner-height, 0px)'
		);
	});

	it('a sáv abba a változóba írja a magasságát, amit a közös változó olvas', () => {
		const banner = readFileSync(
			join(
				APP_ROOT,
				'app/shared/daily-question/daily-question-banner.component.ts'
			),
			'utf8'
		);

		expect(banner).toContain("'--mc-banner-height'");
	});
});
