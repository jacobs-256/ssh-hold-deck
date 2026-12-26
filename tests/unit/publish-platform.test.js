import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeChecksums, parseChecksums, signedPlatforms } from '../../scripts/publish-platform.mjs';

test('checksums keep other platforms and replace this platform', () => {
  const oldHash = 'a'.repeat(64);
  const sharedHash = 'b'.repeat(64);
  const replacedHash = 'c'.repeat(64);
  const addedHash = 'd'.repeat(64);
  const merged = mergeChecksums(`${oldHash}  old.exe\n${sharedHash}  shared.dmg\n`, new Map([['shared.dmg', replacedHash], ['new.dmg', addedHash]]));
  assert.deepEqual([...parseChecksums(merged)], [['new.dmg', addedHash], ['old.exe', oldHash], ['shared.dmg', replacedHash]]);
});

test('updater manifest includes only signed assets already attached', () => {
  const assets = new Set(['SSH-Hold-Deck_1.2.9_windows-x64_setup.exe', 'SSH-Hold-Deck_1.2.9_windows-x64_setup.exe.sig']);
  const platforms = signedPlatforms({
    version: '1.2.9', repository: 'owner/repo', tag: 'v1.2.9', assetNames: assets,
    signatures: new Map([['SSH-Hold-Deck_1.2.9_windows-x64_setup.exe', 'sig']]),
  });
  assert.deepEqual(Object.keys(platforms), ['windows-x86_64']);
  assert.equal(platforms['windows-x86_64'].url, 'https://github.com/owner/repo/releases/download/v1.2.9/SSH-Hold-Deck_1.2.9_windows-x64_setup.exe');
  assert.throws(() => signedPlatforms({ version: '1.2.9', repository: 'nope', tag: 'v1.2.9', assetNames: assets, signatures: new Map() }), /repository/);
});
