/**
 * Loads tested halves from `apps/functions/src` as they are, with Node's type
 * stripping (Node 22.18 or newer), so a script decides exactly as the
 * deployed function does (#145).
 *
 * The functions import each other without an extension (`./spotify-match`),
 * as their own `tsc` (`moduleResolution: node16`, CommonJS output) wants.
 * Node cannot resolve that form, so a resolve hook retries a relative,
 * extensionless specifier from a `.ts` file with `.ts`. Nothing else is
 * touched: packages, `node:` builtins and specifiers with an extension go
 * through as they are. Type-only imports are stripped and never resolved.
 *
 *   const { loadFunctionsSource } = await import('./functions-source.mjs');
 *   const { youtubeMusicMoves } = await loadFunctionsSource('youtube-match.ts');
 */

import * as nodeModule from 'node:module';

const HAS_EXTENSION = /\.[cm]?[jt]s$/;

function needsNewerNode() {
	console.error(
		'This script loads apps/functions/src as TypeScript, which needs Node ' +
			`22.18 or newer (this is ${process.version}).`
	);
	process.exit(1);
}

if (typeof nodeModule.registerHooks !== 'function') {
	needsNewerNode();
}

nodeModule.registerHooks({
	resolve(specifier, context, nextResolve) {
		try {
			return nextResolve(specifier, context);
		} catch (error) {
			const retry =
				error?.code === 'ERR_MODULE_NOT_FOUND' &&
				specifier.startsWith('.') &&
				!HAS_EXTENSION.test(specifier) &&
				context.parentURL?.endsWith('.ts');

			if (!retry) throw error;

			return nextResolve(`${specifier}.ts`, context);
		}
	},
});

/** Imports `apps/functions/src/<file>`; says so when Node cannot. */
export async function loadFunctionsSource(file) {
	try {
		return await import(
			new URL(`../../apps/functions/src/${file}`, import.meta.url).href
		);
	} catch (error) {
		if (error?.code === 'ERR_UNKNOWN_FILE_EXTENSION') needsNewerNode();

		throw error;
	}
}
