import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, sign } from 'node:crypto';
import { test } from 'node:test';
import { verifyArchive } from './install_party_voice.mjs';

// Only in-memory fixtures. Neither a network nor the real signing key is needed.
const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const key = publicKey.export({ type: 'spki', format: 'der' });
const bytes = Buffer.from('test archive');
const integrity = 'sha512-' + createHash('sha512').update(bytes).digest('base64');
function metadata(release = 'livekit-client@2.26.3') {
  const sig = sign('sha256', Buffer.from(release + ':' + integrity), privateKey).toString('base64');
  return { integrity, signatures: [{ sig }] };
}

test('accepts only the signed bytes for the pinned name and version', () => {
  assert.doesNotThrow(() => verifyArchive(bytes, metadata(), key));
  assert.throws(() => verifyArchive(Buffer.from('changed'), metadata(), key), /digest/);
  assert.throws(() => verifyArchive(bytes, metadata('another@2.26.3'), key), /signature/);
  assert.throws(() => verifyArchive(bytes, metadata('livekit-client@2.26.2'), key), /signature/);
});

test('fails closed on missing metadata, unsigned archives and untrusted signatures', () => {
  assert.throws(() => verifyArchive(bytes, undefined), /digest/);
  assert.throws(() => verifyArchive(bytes, { integrity }), /signature/);
  assert.throws(() => verifyArchive(bytes, metadata()), /signature/);
});
