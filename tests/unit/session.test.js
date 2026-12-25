import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../../public/session.js', import.meta.url), 'utf8');
function fixture(options = {}) {
  let response = { ok: true, status: 200, json: async () => ({ authenticated: true }) };
  let reloads = 0, locked = false;
  const events = {}, calls = [];
  const context = {
    URL, AbortSignal,
    location: { href: 'http://localhost:8787/', origin: 'http://localhost:8787', reload() { reloads++; } },
    document: { visibilityState: 'visible', body: { classList: { add() { locked = true; } } },
      addEventListener(name, fn) { events[name] = fn; } },
    addEventListener(name, fn) { events[name] = fn; },
    setInterval(fn) { events.interval = fn; },
    fetch: async (url, init) => {
      calls.push({ url: typeof url === 'string' || url instanceof URL ? String(url) : url.url, method: init?.method || 'GET' });
      if (response instanceof Error) throw response; return response;
    },
    localStorage: options.localStorage,
    setTimeout: options.setTimeout,
    clearTimeout: options.clearTimeout,
  };
  if (options.now) context.Date = { now: options.now };
  context.window = context;
  vm.runInNewContext(source, context);
  return { context, events, calls, set response(value) { response = value; }, get reloads() { return reloads; }, get locked() { return locked; } };
}
test('protected API 401 locks the UI and returns to login across API consumers', async () => {
  const app = fixture();
  app.context.Session.activate();
  app.response = { status: 401 };
  await app.context.fetch('/api/auth/login');
  await app.context.fetch('https://example.com/api/settings');
  assert.equal(app.reloads, 0);
  await app.context.fetch('/api/system/agent-skills');
  await app.context.fetch({ url: 'http://localhost:8787/api/settings/service' });
  assert.equal(app.reloads, 1);
  assert.equal(app.locked, true);
});
test('foreground and periodic checks detect expiration without treating network failures as logout', async () => {
  const app = fixture();
  app.response = { ok: true, json: async () => ({ authenticated: false }) };
  await app.events.focus();
  assert.equal(app.reloads, 0);
  app.context.Session.activate();
  app.context.document.visibilityState = 'hidden';
  await app.events.interval();
  assert.equal(app.reloads, 0);
  app.context.document.visibilityState = 'visible';
  app.response = new Error('offline');
  await app.events.focus();
  assert.equal(app.reloads, 0);
  app.response = { ok: true, json: async () => ({ authenticated: false }) };
  await app.events.visibilitychange();
  assert.equal(app.reloads, 1);
});
test('idle timeout uses the existing login lock and resets on activity', async () => {
  let now = 10_000;
  const timers = [];
  const stored = { 'ssh-hold-lock-timeout': '30' };
  const app = fixture({
    now: () => now,
    localStorage: { getItem: key => stored[key] ?? null },
    setTimeout(fn, delay) { timers.push({ fn, delay, cleared: false }); return timers.length; },
    clearTimeout(id) { if (timers[id - 1]) timers[id - 1].cleared = true; },
  });
  app.context.Session.activate();
  assert.equal(timers.length, 1);
  assert.equal(timers[0].delay, 30000);
  now = 10_500;
  app.events.pointerdown();
  assert.equal(timers.filter(timer => !timer.cleared).length, 1);
  now = 11_000;
  app.events.mousemove();
  assert.equal(timers[0].cleared, true);
  assert.equal(timers.at(-1).delay, 30000);
  stored['ssh-hold-lock-timeout'] = '0';
  app.events.storage({ key: 'ssh-hold-lock-timeout' });
  assert.equal(timers.at(-1).cleared, true);
  app.context.Session.setLockTimeout(600);
  assert.equal(timers.at(-1).delay, 600000);
  const selected = timers.at(-1);
  app.context.Session.setLockTimeout(15);
  assert.equal(selected.cleared, false);
  app.response = { ok: false, status: 503 };
  await selected.fn();
  assert.equal(app.reloads, 0);
  assert.equal(app.locked, false);
  assert.equal(timers.at(-1).delay, 600000);
  app.response = { ok: true, status: 200 };
  await timers.at(-1).fn();
  assert.equal(app.reloads, 1);
  assert.equal(app.locked, true);
  assert.deepEqual(app.calls.at(-1), { url: '/api/auth/logout', method: 'POST' });
});
