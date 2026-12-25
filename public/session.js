(() => {
  const originalFetch = window.fetch.bind(window);
  let active = false, redirecting = false, checking = false;
  function expire() {
    if (!active || redirecting) return;
    redirecting = true;
    document.body.classList.add('auth-locked');
    location.reload();
  }
  window.fetch = async (...args) => {
    const response = await originalFetch(...args);
    const input = args[0];
    const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url, location.href);
    if (url.origin === location.origin && url.pathname.startsWith('/api/')
      && !['/api/auth/login', '/api/auth/setup', '/api/auth/status'].includes(url.pathname)
      && response.status === 401) expire();
    return response;
  };
  async function check() {
    if (!active || redirecting || checking || document.visibilityState === 'hidden') return;
    checking = true;
    try {
      const response = await originalFetch('/api/auth/status', { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (response.ok && (await response.json()).authenticated === false) expire();
    } catch {
      // A sleeping service or temporary network failure does not imply logout.
    } finally { checking = false; }
  }
  const lockChoices = [0, 30, 60, 300, 600];
  let lockMs = 0, lockTimer = 0, lastActivity = 0;
  function readLockMs() {
    try {
      const value = Number(window.localStorage?.getItem('ssh-hold-lock-timeout'));
      return lockChoices.includes(value) ? value * 1000 : 0;
    } catch { return 0; }
  }
  function armLock() {
    if (typeof clearTimeout === 'function') clearTimeout(lockTimer);
    lockTimer = 0;
    if (!active || redirecting || !lockMs || typeof setTimeout !== 'function') return;
    lockTimer = setTimeout(lock, lockMs);
  }
  function noteActivity() {
    if (!active || redirecting || !lockMs) return;
    const now = Date.now();
    if (now - lastActivity < 1000) return;
    lastActivity = now;
    armLock();
  }
  async function lock() {
    if (!active || redirecting) return;
    redirecting = true;
    try {
      const response = await originalFetch('/api/auth/logout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      if (!response.ok && response.status !== 401) throw new Error('logout failed');
    } catch {
      redirecting = false;
      lastActivity = Date.now();
      armLock();
      return;
    }
    document.body.classList.add('auth-locked');
    location.reload();
  }
  function applyLockTimeout(seconds) {
    if (seconds === undefined) lockMs = readLockMs();
    else {
      const value = Number(seconds);
      if (!lockChoices.includes(value)) return;
      lockMs = value * 1000;
    }
    lastActivity = Date.now();
    armLock();
  }
  window.Session = {
    activate() { active = true; applyLockTimeout(readLockMs() / 1000); },
    check,
    setLockTimeout: applyLockTimeout,
  };
  window.addEventListener('focus', check);
  document.addEventListener('visibilitychange', check);
  setInterval(check, 60000);
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'mousemove']) {
    window.addEventListener(type, noteActivity, { capture: true, passive: true });
  }
  window.addEventListener('storage', event => { if (event.key === 'ssh-hold-lock-timeout') applyLockTimeout(); });
})();
