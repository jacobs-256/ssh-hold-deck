import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const updaterNames = version => [
  ['darwin-aarch64', `SSH-Hold-Deck_${version}_macos-arm64.app.tar.gz`],
  ['darwin-x86_64', `SSH-Hold-Deck_${version}_macos-x64.app.tar.gz`],
  ['windows-x86_64', `SSH-Hold-Deck_${version}_windows-x64_setup.exe`],
];

export function parseChecksums(text) {
  const sums = new Map();
  for (const line of String(text || '').split('\n')) {
    const match = /^([a-f0-9]{64})  (.+)$/.exec(line.trim());
    if (match) sums.set(match[2], match[1]);
  }
  return sums;
}

export function mergeChecksums(existing, local) {
  const sums = parseChecksums(existing);
  for (const [name, hash] of local) sums.set(name, hash);
  return [...sums.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([name, hash]) => `${hash}  ${name}`).join('\n') + (sums.size ? '\n' : '');
}

export function signedPlatforms({ version, repository, tag, assetNames, signatures }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository || '')) throw Error('Invalid release repository');
  if (!/^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(tag || '')) throw Error('Invalid release tag');
  const platforms = {};
  for (const [platform, filename] of updaterNames(version)) {
    if (!assetNames.has(filename) || !assetNames.has(`${filename}.sig`)) continue;
    const signature = (signatures.get(filename) || '').trim();
    if (!signature) throw Error(`Missing signature text for ${filename}`);
    platforms[platform] = {
      signature,
      url: `https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(filename)}`,
    };
  }
  return platforms;
}

function gh(args) {
  const result = spawnSync('gh', args, { encoding: 'utf8' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error((result.stderr || result.stdout || `gh ${args[0]} failed`).trim());
  return result.stdout;
}

function releaseView(tag, repository) {
  return JSON.parse(gh(['release', 'view', tag, '--repo', repository, '--json', 'assets,body']));
}

async function download(tag, repository, pattern) {
  const directory = await mkdtemp(path.join(tmpdir(), 'deck-release-'));
  const result = spawnSync('gh', ['release', 'download', tag, '--repo', repository, '--pattern', pattern, '--dir', directory, '--clobber'], { encoding: 'utf8' });
  if (result.status !== 0) {
    await rm(directory, { recursive: true, force: true });
    return new Map();
  }
  const files = new Map();
  for (const name of await readdir(directory)) files.set(name, await readFile(path.join(directory, name), 'utf8'));
  await rm(directory, { recursive: true, force: true });
  return files;
}

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  const directory = path.resolve(process.argv[2] || 'dist-desktop');
  const tag = process.env.RELEASE_TAG || '';
  const repository = process.env.REPOSITORY || process.env.GITHUB_REPOSITORY || '';
  if (!/^v\d+\.\d+\.\d+(?:-[\w.-]+)?$/.test(tag)) throw Error(`Invalid release tag: ${tag}`);
  releaseView(tag, repository);
  const names = await readdir(directory);
  const installers = names.filter(name => !name.endsWith('.sha256') && !name.endsWith('.json'));
  if (!installers.length) throw Error(`No installer found in ${directory}`);
  gh(['release', 'upload', tag, ...installers.map(name => path.join(directory, name)), '--repo', repository, '--clobber']);
  const localSums = new Map();
  for (const name of names.filter(item => item.endsWith('.sha256'))) {
    for (const [file, hash] of parseChecksums(await readFile(path.join(directory, name), 'utf8'))) localSums.set(file, hash);
  }
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    let staging;
    let mismatched = false;
    try {
      const current = releaseView(tag, repository);
      const assets = new Set(current.assets.map(asset => asset.name));
      const signatures = await download(tag, repository, '*.sig');
      const platforms = signedPlatforms({ version: tag.slice(1), repository, tag, assetNames: assets, signatures });
      const checksums = mergeChecksums(assets.has('SHA256SUMS.txt') ? [...(await download(tag, repository, 'SHA256SUMS.txt')).values()].join('\n') : '', localSums);
      staging = await mkdtemp(path.join(tmpdir(), 'deck-publish-'));
      const uploads = [];
      if (checksums) {
        await writeFile(path.join(staging, 'SHA256SUMS.txt'), checksums);
        uploads.push(path.join(staging, 'SHA256SUMS.txt'));
      }
      if (Object.keys(platforms).length) {
        const manifest = { version: tag.slice(1), notes: current.body || '', pub_date: new Date().toISOString(), platforms };
        await writeFile(path.join(staging, 'latest.json'), JSON.stringify(manifest, null, 2) + '\n');
        uploads.push(path.join(staging, 'latest.json'));
      }
      if (uploads.length) gh(['release', 'upload', tag, ...uploads, '--repo', repository, '--clobber']);
      const confirmed = releaseView(tag, repository);
      const confirmedNames = new Set(confirmed.assets.map(asset => asset.name));
      const confirmedPlatforms = signedPlatforms({
        version: tag.slice(1), repository, tag, assetNames: confirmedNames,
        signatures: await download(tag, repository, '*.sig'),
      });
      const samePlatforms = JSON.stringify(Object.keys(platforms).sort()) === JSON.stringify(Object.keys(confirmedPlatforms).sort())
        && Object.keys(platforms).every(key => platforms[key].signature === confirmedPlatforms[key].signature);
      const confirmedSums = parseChecksums([...(await download(tag, repository, 'SHA256SUMS.txt')).values()].join('\n'));
      const sameSums = [...localSums.entries()].every(([file, hash]) => confirmedSums.get(file) === hash);
      if (samePlatforms && sameSums) {
        console.log(`Uploaded ${installers.join(', ')} to ${tag}. Updater platforms: ${Object.keys(confirmedPlatforms).join(', ') || 'none'}.`);
        return;
      }
      mismatched = true;
    } catch (error) {
      if (attempt === 5) throw error;
    } finally {
      if (staging) await rm(staging, { recursive: true, force: true });
    }
    if (mismatched && attempt === 5) throw Error('The shared release manifest changed while this platform was uploading.');
    await delay(attempt * 2000);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
