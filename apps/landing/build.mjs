/**
 * Bundles src/page.ts into landing-page/page.js, which is committed: the site itself is
 * served as plain files with no build step.
 *
 * The jar, the folding page and the pen come straight from the app, so the site and the app
 * can't drift apart. APP_REPO can point at another checkout that holds the app's code.
 */
import { build } from 'esbuild';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(process.env.APP_REPO ?? path.join(here, '../..'));

await build({
  entryPoints: [path.join(here, 'src/page.ts')],
  outfile: path.join(here, 'landing-page/page.js'),
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2020',
  // Only what the browser needs from the app's packages, without React Native or the database.
  alias: {
    '@myhappyjar/core': path.join(here, 'src/core.ts'),
    '@myhappyjar/ui': path.join(here, 'src/ui.ts'),
    '@scene': path.join(repo, 'apps/mobile/src/features/jar/scene'),
    '@features': path.join(repo, 'apps/mobile/src/features'),
    '@sketch': path.join(repo, 'packages/ui/src/sketch'),
    '@tokens': path.join(repo, 'packages/ui/src/tokens'),
  },
  logLevel: 'info',
});
