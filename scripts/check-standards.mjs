import { spawnSync } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const blockedSeverities = new Set(['moderate', 'high', 'critical']);
// Accepted only while npm reports no available fix. Remove an entry after upgrading.
export const acceptedAdvisories = new Map([
  ['GHSA-qm7q-q8h9-jg8q', 'DOMPurify template-mode bypass; the UI uses the HTML profile and no patched release is available.'],
  ['GHSA-hrxw-jjj6-2g2j', 'DOMPurify template-mode bypass; SAFE_FOR_TEMPLATES is not enabled.'],
  ['GHSA-37g9-w4hg-h9qr', 'ws development-dependency memory exhaustion; npm audit reports no patched release yet.'],
]);

export function advisoryId(via) {
  const url = typeof via === 'string' ? via : via?.url || '';
  return url.match(/GHSA-[0-9a-z-]+/i)?.[0] || '';
}

export function unacceptableAdvisories(report) {
  const problems = [];
  for (const vulnerability of Object.values(report?.vulnerabilities || {})) {
    if (!blockedSeverities.has(vulnerability.severity)) continue;
    const advisories = (vulnerability.via || []).filter(item => typeof item !== 'string');
    if (!advisories.length) continue;
    for (const advisory of advisories) {
      const id = advisoryId(advisory);
      const accepted = acceptedAdvisories.has(id);
      if (!accepted || vulnerability.fixAvailable) {
        problems.push(`${vulnerability.name}: ${id || advisory.title || vulnerability.severity}${vulnerability.fixAvailable ? ' has a fix available' : ''}`);
      }
    }
  }
  return problems;
}

export function forbiddenTrackedPath(file) {
  const normalized = file.replaceAll('\\', '/');
  return /(?:^|\/)(?:\.env(?:\.[^/]+)?|id_rsa|id_ed25519|id_ecdsa)$/i.test(normalized)
    || /(?:^|\/)[^/]+\.(?:pem|p12|pfx|sqlite|sqlite3|db)$/i.test(normalized)
    || /(?:^|\/)credentials\.json$/i.test(normalized);
}

export function unpinnedActions(source) {
  const problems = [];
  for (const match of source.matchAll(/^\s*-?\s*uses:\s*['"]?([^'"\s#]+)/gm)) {
    const uses = match[1];
    if (uses.startsWith('./') || uses.startsWith('docker://')) continue;
    if (!/^[\w.-]+\/[\w.-]+@[0-9a-f]{40}$/.test(uses)) problems.push(uses);
  }
  return problems;
}

async function sourceFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (['node_modules', 'target', 'desktop', 'vendor'].includes(entry.name)) continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sourceFiles(full));
    else if (/\.(?:js|mjs)$/.test(entry.name)) files.push(full);
  }
  return files;
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

async function main() {
  for (const directory of ['public', 'scripts', 'tests']) {
    for (const file of await sourceFiles(path.join(root, directory))) {
      const result = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
      if (result.status !== 0) fail(result.stderr || `JavaScript syntax check failed: ${path.relative(root, file)}`);
    }
  }
  const tracked = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' });
  if (tracked.status !== 0) fail(tracked.stderr || 'git ls-files failed');
  else {
    for (const file of tracked.stdout.split('\0').filter(Boolean)) {
      if (forbiddenTrackedPath(file)) fail(`Tracked sensitive file: ${file}`);
    }
  }
  const workflowDirectory = path.join(root, '.github', 'workflows');
  for (const entry of await readdir(workflowDirectory)) {
    if (!entry.endsWith('.yml') && !entry.endsWith('.yaml')) continue;
    const source = await readFile(path.join(workflowDirectory, entry), 'utf8');
    for (const uses of unpinnedActions(source)) fail(`Unpinned GitHub Action in ${entry}: ${uses}`);
    if (source.includes('pull_request_target')) fail(`${entry} must not use pull_request_target`);
    if (entry !== 'desktop-release.yml' && /desktop:build|tauri build|cargo build --release/.test(source)) {
      fail(`${entry} must not build the desktop application`);
    }
  }
  const audit = spawnSync('npm', ['audit', '--json'], { cwd: root, encoding: 'utf8' });
  let report;
  try { report = JSON.parse(audit.stdout || '{}'); }
  catch { fail(audit.stderr || 'npm audit did not return JSON'); report = { vulnerabilities: {} }; }
  for (const problem of unacceptableAdvisories(report)) fail(`Dependency advisory: ${problem}`);
  if (process.exitCode) process.exit(process.exitCode);
  console.log('Standards check passed: syntax, secrets, pinned actions, and dependency advisories.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
