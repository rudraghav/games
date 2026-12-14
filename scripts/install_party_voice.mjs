// Optional build step. Only the SRI is written to stdout. See docs/PARTY_VOICE.md.
import { execFileSync } from 'node:child_process';
import { createHash, verify } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const version = '2.26.3';
const registry = 'https://registry.npmjs.org/livekit-client';
const bundle = 'livekit-client.umd.js';
const target = new URL(`../apps/web/public/vendor/livekit-client-${version}/`, import.meta.url);

// npm registry ECDSA public key pinned by this project's pnpm 11.25.0.
// Rotate deliberately. Never trust a key received alongside the archive.
// https://docs.npmjs.com/about-registry-signatures/
const registryKey = Buffer.from(
  'MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEY6Ya7W++7aUPzvMTrezH6Ycx3c+HOKYCcNGybJZSCJq/fd7Qa8uuAKtdIkUQtQiEKERhAmE5lMMJhP8OkDOa2g==',
  'base64',
);

export function verifyArchive(bytes, dist, publicKey = registryKey) {
  const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
  if (integrity !== dist?.integrity) throw new Error('Unexpected LiveKit archive digest.');
  const message = Buffer.from(`livekit-client@${version}:${integrity}`);
  const key = { key: publicKey, format: 'der', type: 'spki' };
  if (
    !dist.signatures?.some(({ sig }) => verify('sha256', message, key, Buffer.from(sig, 'base64')))
  )
    throw new Error('LiveKit registry signature unavailable or invalid.');
}

// Stream only the named file to stdout. No archive paths, package scripts,
// transitive dependencies or registry metadata control a filesystem write.
export function entry(bytes, name) {
  return execFileSync('tar', ['-xzOf', '-', 'package/' + name], {
    input: bytes,
    maxBuffer: 8 * 1024 * 1024,
  });
}

async function download(path) {
  const response = await fetch(registry + path, {
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error('LiveKit download failed: HTTP ' + response.status);
  return response;
}

function installFile(name, data) {
  const file = new URL(name, target);
  try {
    writeFileSync(file, data, { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST' || !readFileSync(file).equals(data)) throw error;
  }
}

async function install() {
  const { dist } = await (await download('/' + version)).json();
  const response = await download(`/-/livekit-client-${version}.tgz`);
  const bytes = Buffer.from(await response.arrayBuffer());
  verifyArchive(bytes, dist);
  const script = entry(bytes, 'dist/' + bundle);
  const license = entry(bytes, 'LICENSE');
  if (!script.length || !license.length) throw new Error('Incomplete LiveKit distribution.');
  mkdirSync(target, { recursive: true });
  installFile('LICENSE', license);
  installFile(bundle, script);
  process.stdout.write('sha384-' + createHash('sha384').update(script).digest('base64') + '\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await install();
