// Pin the artwork independently of the deployment. Players load just the files
// they use from Games. No GitHub requests, secrets or artist API keys at runtime.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';

const revision = '03f127d2f72bd2939f888ce3bc9859aa1b508996';
const expected = '03de9204756e7c7f0305577c747889b33a31bebb0decd86d63ea77ba1b7d1daa';
const cars = fileURLToPath(new URL('./public/cars/', import.meta.url));
const rig = fileURLToPath(new URL('./public/parts/diablo-sv.glb', import.meta.url));
const credits = ['benchmark', 'fleet', 'models', 'scans', 'studies'].map((n) => n + '.json');
const ids = [];
for (const file of credits) {
  const manifest = JSON.parse(await readFile(join(cars, file), 'utf8'));
  ids.push(...manifest.cars.map((c) => c.id));
}
if (new Set(ids).size !== 549 || ids.length !== 549 || ids.some((id) => !/^[\w-]+$/.test(id)))
  throw new Error('Invalid Bay 06 model list');
const names = ids.sort().flatMap((id) => [id + '.glb', id + '.png']);
const allowed = new Set([...names, ...credits]);

async function verify(directory) {
  const digest = createHash('sha256');
  const files = await readdir(directory);
  if (files.length !== allowed.size || files.some((file) => !allowed.has(file)))
    throw new Error('Unexpected files in Bay 06 artwork');
  for (const name of [...names, 'diablo-sv.glb']) {
    const path = name === 'diablo-sv.glb' ? rig : join(directory, name);
    if (!(await lstat(path)).isFile()) throw new Error('Expected a regular file for ' + name);
    digest.update(name);
    digest.update(
      createHash('sha256')
        .update(await readFile(path))
        .digest(),
    );
  }
  if (digest.digest('hex') !== expected) throw new Error('Bay 06 artwork checksum failed');
}

async function install() {
  const scratch = await mkdtemp(join(tmpdir(), 'bay06-pack-'));
  try {
    const archive = join(scratch, 'pack.tar.gz');
    const staging = join(scratch, 'cars');
    await mkdir(staging);
    const response = await fetch('https://codeload.github.com/rudraghav/games/tar.gz/' + revision, {
      signal: AbortSignal.timeout(240000),
      redirect: 'error',
    });
    if (!response.ok || !response.body)
      throw new Error('Bay 06 pack unavailable ' + response.status);
    await pipeline(response.body, createWriteStream(archive));
    execFileSync('tar', ['-xzf', archive, '-C', staging, '--strip-components=1'], {
      timeout: 90000,
    });
    await verify(staging);
    for (const name of names) await copyFile(join(staging, name), join(cars, name));
  } finally {
    await rm(scratch, { force: true, recursive: true });
  }
}

const existing = await readdir(cars, { withFileTypes: true });
if (existing.some((entry) => !entry.isFile() || !allowed.has(entry.name)))
  throw new Error('Unreviewed Bay 06 asset in public/cars');
if (existing.length !== allowed.size) await install();
await verify(cars);
console.log('Bay 06 artwork verified (' + ids.length + ' models and previews)');
