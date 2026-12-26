import test from 'node:test';
import assert from 'node:assert/strict';
import { unacceptableAdvisories, forbiddenTrackedPath, unpinnedActions } from '../../scripts/check-standards.mjs';

test('moderate and higher advisories fail the compliance check', () => {
  const report = { vulnerabilities: { dompurify: { name: 'dompurify', severity: 'high', fixAvailable: false, via: [{ url: 'https://github.com/advisories/GHSA-qm7q-q8h9-jg8q', title: 'template bypass' }] } } };
  assert.equal(unacceptableAdvisories(report).length, 1);
  report.vulnerabilities.dompurify.fixAvailable = true;
  assert.match(unacceptableAdvisories(report)[0], /has a fix available/);
  assert.deepEqual(unacceptableAdvisories({ vulnerabilities: { leftpad: { name: 'leftpad', severity: 'moderate', fixAvailable: false, via: [{ url: 'https://github.com/advisories/GHSA-0000-0000-0000' }] } } }).length, 1);
  assert.deepEqual(unacceptableAdvisories({ vulnerabilities: { example: { name: 'example', severity: 'low', via: [{ url: 'https://github.com/advisories/GHSA-0000-0000-0000' }] } } }), []);
});

test('tracked secrets are rejected and ordinary sources are not', () => {
  for (const file of ['.env', 'config/.env.local', 'keys/id_ed25519', 'certs/server.pem', 'data/channels.sqlite', 'backup/credentials.json']) {
    assert.equal(forbiddenTrackedPath(file), true, file);
  }
  for (const file of ['public/index.html', 'scripts/check-standards.mjs', 'public/assets/agents/LICENSE', 'README.md']) {
    assert.equal(forbiddenTrackedPath(file), false, file);
  }
});

test('GitHub Actions must be pinned to a full commit', () => {
  assert.deepEqual(unpinnedActions('      - uses: actions/checkout@34e114876b0b11c390a56381ad16ebd13914f8d5\n'), []);
  assert.deepEqual(unpinnedActions('      - uses: ./.github/actions/local\n'), []);
  assert.deepEqual(unpinnedActions('      - uses: actions/checkout@v4\n'), ['actions/checkout@v4']);
});
