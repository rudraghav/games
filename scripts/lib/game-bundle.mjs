// Shared by the scripts that test, measure, host or export a browser game.
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

/** esbuild is not a dependency of its own: it is found through vitest. */
export function findEsbuild(root = repoRoot) {
  const require = createRequire(resolve(root, 'package.json'));
  return require(require.resolve('esbuild', { paths: [require.resolve('vitest'), root] }));
}

/** An entry that re-exports everything from each named module of a game. */
export const exportAll = (modules) => modules.map((name) => `export * from './${name}'`).join(';');

/** The bundled text of `contents`, whose imports resolve from `dir`. For Node. */
export function bundleForNode({ root = repoRoot, dir, contents }) {
  return findEsbuild(root).buildSync({
    stdin: { resolveDir: resolve(root, dir), contents },
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
  }).outputFiles[0].text;
}

export const importCode = (code) =>
  import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));

export const loadGameModules = (options) => importCode(bundleForNode(options));

/** The licences of the packages inside an exported page, as one script comment. */
export function licenceNotice(root = repoRoot) {
  const web = resolve(root, 'apps/web/node_modules');
  const modules = existsSync(resolve(web, 'three/LICENSE')) ? web : resolve(root, 'node_modules');
  const text = ['three', 'lucide-react']
    .map((name) => readFileSync(resolve(modules, name, 'LICENSE'), 'utf8'))
    .join('\n');
  return `/* ${text.replaceAll('*/', '* /')} */`;
}

/** Code that is safe inside a <script> element. */
export const inlineScript = (code) => code.replace(/<\/script/gi, '<\\/script');
