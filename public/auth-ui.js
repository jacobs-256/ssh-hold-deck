(() => {
  document.body.classList.add('ui-aligned');
  let sidebarCollapsed = false;
  try { sidebarCollapsed = localStorage.getItem('ssh-hold-sidebar-collapsed') === '1'; } catch {}
  document.body.classList.toggle('sidebar-collapsed', sidebarCollapsed);
  document.querySelector('.sidebar .logo small')?.remove();
  document.querySelector('main>header p')?.remove();
  const textScales={small:0.9,default:1,large:1.1,xlarge:1.2};
  let textSize='default';
  try {const saved=localStorage.getItem('ssh-hold-text-size');if(Object.hasOwn(textScales,saved))textSize=saved;} catch {}
  function applyTextSize(size) {
    textSize=size;
    document.documentElement.style.zoom=String(textScales[size]);
    document.documentElement.style.setProperty('--app-scale',String(textScales[size]));
  }
  applyTextSize(textSize);
  const normalizeIcons = root => {
    for (const button of root.querySelectorAll('.close,.message-close')) {
      if (button.querySelector('svg,i')) continue;
      button.innerHTML = '<i data-lucide="x" aria-hidden="true"></i>';
      button.setAttribute('aria-label', I18n.t('关闭'));
    }
    for (const marker of root.querySelectorAll('.message-icon')) {
      if (marker.querySelector('svg,i')) continue;
      marker.innerHTML = '<i data-lucide="circle-alert" aria-hidden="true"></i>';
    }
    lucide.createIcons();
  };
  let iconUpdate = false;
  new MutationObserver(records => {
    if (iconUpdate || !records.some(record => record.target.matches?.('.message-icon') && !record.target.querySelector('svg,i') || [...record.addedNodes].some(node => node.nodeType === 1 && (node.matches?.('dialog,.close,.message-close') || node.querySelector?.('.close,.message-close'))))) return;
    iconUpdate = true; normalizeIcons(document); iconUpdate = false;
  }).observe(document.body, {childList:true,subtree:true});
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet'; stylesheet.href = '/assets/desktop.css';
  document.head.append(stylesheet);
  const icon = name => `<i data-lucide="${name}" aria-hidden="true"></i>`;
  document.querySelector('.logo>span').innerHTML = '<img class="brand-icon brand-icon-light" src="/assets/ssh-hold-deck-light.svg" width="32" height="32" alt=""><img class="brand-icon brand-icon-dark" src="/assets/ssh-hold-deck-dark.svg" width="32" height="32" alt="">';
  const channelMenu = document.querySelector('.sidebar nav');
  channelMenu.setAttribute('aria-label', I18n.t('通道管理'));
  channelMenu.innerHTML = [
    ['', 'layers', '通道列表', 'total'],
    ['畅通', 'circle-check', '畅通', 'up'],
    ['已断开', 'unplug', '已断开', 'down'],
  ].map(([status, symbol, label, count]) => `<button type="button" data-status="${status}" class="${status ? '' : 'active'}" aria-pressed="${!status}" title="${I18n.t(label)}">${icon(symbol)}<span>${I18n.t(label)}</span><span class="nav-count" data-count="${count}">0</span></button>`).join('');
  const syncNavigation = () => {
    for (const button of channelMenu.querySelectorAll('button')) {
      const active = !document.querySelector('.preferences-page:not([hidden]),.dashboard-page:not([hidden])') && button.dataset.status === document.querySelector('#status').value;
      button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active));
      button.querySelector('.nav-count').textContent = document.getElementById(button.querySelector('.nav-count').dataset.count).textContent;
    }
  };
  channelMenu.addEventListener('click', event => {
    const button = event.target.closest('button'); if (!button) return;
    const status = document.querySelector('#status'); status.value = button.dataset.status;
    location.hash = '/channels' + (status.value ? '?status=' + encodeURIComponent(status.value) : '');
    status.dispatchEvent(new Event('change')); syncNavigation();
  });
  document.querySelector('#status').addEventListener('change', syncNavigation);
  new MutationObserver(syncNavigation).observe(document.querySelector('.summary'), { subtree:true, childList:true, characterData:true });
  document.querySelector('.search>span').innerHTML = icon('search');
  document.querySelector('#search').setAttribute('aria-label', I18n.t('搜索通道名、目标地址...'));
  for (const id of ['status', 'auth-filter']) {
    const field = document.getElementById(id); field.setAttribute('aria-label', field.options[0].textContent);
  }
  document.querySelector('#refresh').innerHTML = icon('refresh-cw');
  document.querySelector('#refresh').setAttribute('aria-label', I18n.t('刷新'));
  const importButton = document.querySelector('#import');
  importButton.innerHTML = icon('import');
  importButton.title = I18n.t('从 ~/.ssh/hold 导入通道配置');
  importButton.setAttribute('aria-label', importButton.title);
  const addButton = document.querySelector('#add');
  addButton.innerHTML = icon('plus');
  addButton.classList.add('square');
  addButton.title = I18n.t('添加通道');
  addButton.setAttribute('aria-label', addButton.title);
  document.querySelector('#modal .close').innerHTML = icon('x');
  document.querySelector('#modal .close').setAttribute('aria-label', I18n.t('关闭'));
  lucide.createIcons();
  const login = document.createElement('dialog');
  login.id = 'login-dialog';
  login.innerHTML = I18n.html(`<form id="login-form"><div class="modal-head"><div><p class="login-brand">SSH Hold Deck</p><h2>密码登录</h2></div><i data-lucide="lock-keyhole"></i></div><label>密码<input name="password" type="password" required maxlength="256" autocomplete="current-password"></label><label id="login-confirm" hidden>确认密码<input name="confirmPassword" type="password" maxlength="256" autocomplete="new-password"></label><p class="error" role="alert"></p><div class="actions"><button class="primary" type="submit">登录</button></div></form>`);
  document.body.append(login);
  const loginBrand = login.querySelector('.login-brand');
  loginBrand.innerHTML = '<img class="brand-icon brand-icon-light" src="/assets/ssh-hold-deck-light.svg" width="48" height="48" alt=""><img class="brand-icon brand-icon-dark" src="/assets/ssh-hold-deck-dark.svg" width="48" height="48" alt=""><span class="login-identity"><strong>SSH Hold Deck</strong><small>v1.2.9</small></span>';
  login.querySelector('.modal-head').before(loginBrand);
  login.querySelector('.modal-head > i')?.remove();
  const loginFooter = document.createElement('div');
  loginFooter.className = 'login-footer';
  const author = document.createElement('a');
  author.className = 'login-author';
  author.href = 'https://github.com/jacobs-256/ssh-hold-deck';
  author.target = '_blank';
  author.rel = 'noopener noreferrer';
  author.textContent = '@Jacobs';
  if (window.__TAURI__?.core?.invoke) author.addEventListener('click', event => {
    event.preventDefault();
    window.__TAURI__.core.invoke('desktop_open_link', { url: author.href }).catch(() => {});
  });
  loginFooter.append('Powered by ', author, ' · ', loginBrand.querySelector('small'));
  login.querySelector('form').append(loginFooter);
  const loginForm = login.querySelector('form');
  const retryLogin = document.createElement('button');
  retryLogin.type = 'button'; retryLogin.className = 'secondary'; retryLogin.hidden = true;
  retryLogin.textContent = I18n.t('重新加载');
  login.querySelector('.actions').prepend(retryLogin);
  retryLogin.onclick = () => { retryLogin.disabled = true; location.reload(); };
  let setup = false, submitting = false;
  const call = async (url, body) => {
    const response = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, cache: 'no-store' });
    const result = await response.json();
    if (!response.ok) throw new Error(I18n.t(result.error || '请求失败'));
    return result;
  };
  function showLogin(configured) {
    setup = !configured;
    login.classList.toggle('login-setup', setup);
    login.querySelector('h2').textContent = setup ? I18n.t('设置登录密码') : I18n.t('密码登录');
    login.querySelector('button[type=submit]').textContent = setup ? I18n.t('设置并登录') : I18n.t('登录');
    login.querySelector('#login-confirm').hidden = !setup;
    loginForm.elements.confirmPassword.required = setup;
    loginForm.elements.password.minLength = setup ? 8 : 1;
    loginForm.elements.password.autocomplete = setup ? 'new-password' : 'current-password';
    loginForm.elements.password.placeholder = setup ? I18n.t('至少 8 个字符') : '';
    I18n.mountPicker(login);
    if (!login.open) login.showModal();
    lucide.createIcons(); loginForm.elements.password.focus();
  }
  login.addEventListener('cancel', event => event.preventDefault());
  loginForm.onsubmit = async event => {
    event.preventDefault(); if (submitting) return;
    const body = Object.fromEntries(new FormData(loginForm));
    const error = login.querySelector('.error'); error.textContent = '';
    if (setup && body.password !== body.confirmPassword) { error.textContent = I18n.t('两次输入的密码不一致'); return; }
    submitting = true; loginForm.querySelector('[type=submit]').disabled = true;
    try { await call(setup ? '/api/auth/setup' : '/api/auth/login', body); location.reload(); }
    catch (e) {
      error.textContent = e.message;
      try { const state = await call('/api/auth/status'); if (state.configured && setup) { showLogin(true); error.textContent = I18n.t('密码已设置，请登录'); } } catch {}
    } finally { submitting = false; loginForm.querySelector('[type=submit]').disabled = false; }
  };

  function settings() {
    const area = document.createElement('div'); area.className = 'account-settings';
    area.innerHTML = I18n.html(`<button type="button" class="settings-toggle" title="设置" aria-label="设置" aria-haspopup="menu" aria-expanded="false"><i data-lucide="settings"></i><span>设置</span></button><button type="button" class="sidebar-collapse" title="收起侧栏" aria-label="收起侧栏" aria-expanded="true"><i data-lucide="panel-left-close"></i></button><div class="account-menu" role="menu" hidden><button type="button" role="menuitem" data-action="password"><i data-lucide="key-round"></i>修改密码</button><button type="button" role="menuitem" data-action="logout"><i data-lucide="log-out"></i>退出登录</button></div>`);
    document.querySelector('.sidebar').append(area);
    const toggle = area.querySelector('.settings-toggle'), menu = area.querySelector('.account-menu');
    const collapseButton = area.querySelector('.sidebar-collapse');
    const applySidebarState = (collapsed, persist = true) => {
      sidebarCollapsed = collapsed;
      document.body.classList.toggle('sidebar-collapsed', collapsed);
      if (persist) { try { localStorage.setItem('ssh-hold-sidebar-collapsed', collapsed ? '1' : '0'); } catch {} }
      const label = I18n.t(collapsed ? '展开侧栏' : '收起侧栏');
      collapseButton.innerHTML = icon(collapsed ? 'panel-left-open' : 'panel-left-close');
      collapseButton.title = label;
      collapseButton.setAttribute('aria-label', label);
      collapseButton.setAttribute('aria-expanded', String(!collapsed));
      lucide.createIcons();
    };
    collapseButton.onclick = () => applySidebarState(!sidebarCollapsed);
    applySidebarState(sidebarCollapsed, false);
    const refreshButton = document.createElement('button');
    refreshButton.type = 'button'; refreshButton.setAttribute('role', 'menuitem');
    refreshButton.innerHTML = I18n.html('<i data-lucide="timer"></i>刷新设置'); menu.prepend(refreshButton);
    const refreshDialog = document.createElement('dialog'); refreshDialog.id = 'refresh-dialog';
    refreshDialog.innerHTML = I18n.html('<form><div class="modal-head"><h2>刷新设置</h2><button type="button" class="close" aria-label="关闭">×</button></div><label>刷新间隔（秒）<input name="seconds" type="number" min="5" max="3600" step="1" required value="30"></label><p class="error" role="alert"></p><div class="actions"><button type="button" class="secondary">取消</button><button type="submit" class="primary">保存</button></div></form>');
    document.body.append(refreshDialog);
    const refreshForm = refreshDialog.querySelector('form'); let refreshSaving = false;
    refreshButton.onclick = async () => {
      closeMenu(); refreshDialog.querySelector('.error').textContent = ''; refreshForm.elements.seconds.disabled = true;
      refreshForm.querySelector('[type=submit]').disabled = true; refreshDialog.showModal();
      try { const result = await call('/api/settings/refresh'); refreshForm.elements.seconds.value = result.seconds; }
      catch (error) { refreshDialog.querySelector('.error').textContent = error.message; }
      finally { refreshForm.elements.seconds.disabled = false; refreshForm.querySelector('[type=submit]').disabled = false; }
    };
    refreshDialog.querySelectorAll('.close,.secondary').forEach(button => button.onclick = () => { if (!refreshSaving) refreshDialog.close(); });
    refreshDialog.addEventListener('cancel', event => { if (refreshSaving) event.preventDefault(); });
    refreshForm.onsubmit = async event => {
      event.preventDefault(); if (refreshSaving) return;
      refreshSaving = true; const submit = refreshForm.querySelector('[type=submit]'); submit.disabled = true; submit.textContent = I18n.t('保存中…');
      refreshDialog.querySelector('.error').textContent = '';
      try { await call('/api/settings/refresh', { seconds: Number(refreshForm.elements.seconds.value) }); refreshDialog.close(); }
      catch (error) { refreshDialog.querySelector('.error').textContent = error.message; }
      finally { refreshSaving = false; submit.disabled = false; submit.textContent = I18n.t('保存'); }
    };
    const closeMenu = () => { menu.hidden = true; toggle.setAttribute('aria-expanded', 'false'); };
    toggle.onclick = () => { menu.hidden = !menu.hidden; toggle.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('button').focus(); };
    document.addEventListener('click', event => { if (!area.contains(event.target)) closeMenu(); });
    area.addEventListener('keydown', event => {
      if (event.key === 'Escape') { closeMenu(); toggle.focus(); }
      if (['ArrowDown', 'ArrowUp'].includes(event.key) && !menu.hidden) {
        event.preventDefault(); const items = [...menu.querySelectorAll('button')];
        items[(items.indexOf(document.activeElement) + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
      }
    });
    const change = document.createElement('dialog'); change.id = 'password-dialog';
    change.innerHTML = I18n.html(`<form><div class="modal-head"><h2>修改登录密码</h2><button type="button" class="close" aria-label="关闭">×</button></div><label>原密码<input name="currentPassword" type="password" required maxlength="256" autocomplete="current-password"></label><label>新密码<input name="password" type="password" required minlength="8" maxlength="256" placeholder="至少 8 个字符" autocomplete="new-password"></label><label>确认新密码<input name="confirmPassword" type="password" required maxlength="256" autocomplete="new-password"></label><p class="error" role="alert"></p><div class="actions"><button class="secondary" type="button" data-action="cancel">取消</button><button class="primary" type="submit">保存密码</button></div></form>`);
    document.body.append(change);
    let changing = false;
    const changeForm = change.querySelector('form');
    area.querySelector('[data-action=password]').onclick = () => { closeMenu(); changeForm.reset(); change.querySelector('.error').textContent = ''; change.showModal(); changeForm.elements.currentPassword.focus(); };
    for (const button of change.querySelectorAll('.close,[data-action=cancel]')) button.onclick = () => { if (!changing) change.close(); };
    change.addEventListener('cancel', event => { if (changing) event.preventDefault(); });
    change.addEventListener('close', () => changeForm.reset());
    changeForm.onsubmit = async event => {
      event.preventDefault(); if (changing) return;
      const body = Object.fromEntries(new FormData(changeForm));
      const error = change.querySelector('.error'); error.textContent = '';
      if (body.password !== body.confirmPassword) { error.textContent = I18n.t('两次输入的密码不一致'); return; }
      changing = true; changeForm.querySelector('button[type=submit]').disabled = true;
      try { await call('/api/auth/password', body); location.reload(); }
      catch (e) { error.textContent = e.message; }
      finally { changing = false; changeForm.querySelector('button[type=submit]').disabled = false; }
    };
    area.querySelector('[data-action=logout]').onclick = async () => {
      closeMenu();
      try { await call('/api/auth/logout', {}); location.reload(); } catch (e) { await window.showMessage(e.message); }
    };
    const preferences = document.createElement('section'); preferences.className = 'preferences-page'; preferences.hidden = true;
    preferences.innerHTML = I18n.html(`<div class="preferences-heading"><h1><i data-lucide="settings"></i>设置</h1></div><section class="preferences-section"><h2>外观</h2><div class="preference-row"><h3>主题</h3><div class="theme-options"></div></div><div class="preference-row"><h3>语言</h3><div class="locale-options"></div></div></section><section class="preferences-section"><h2>通道管理</h2><div class="preference-row"><h3>刷新设置</h3><button type="button" class="secondary" data-setting="refresh"><i data-lucide="timer"></i>刷新设置</button></div></section><section class="preferences-section"><h2>账户</h2><div class="preference-row"><h3>修改密码</h3><button type="button" class="secondary" data-setting="password"><i data-lucide="key-round"></i>修改密码</button></div><div class="preference-row"><h3>退出登录</h3><button type="button" class="secondary danger" data-setting="logout"><i data-lucide="log-out"></i>退出登录</button></div></section><div class="preferences-version">SSH Hold Deck <span>v1.2.9</span></div>`);
    document.querySelector('main').append(preferences);
    const textRow=document.createElement('div');textRow.className='preference-row';
    textRow.innerHTML=I18n.html(`<h3>文字大小</h3><div class="text-size-options" role="group" aria-label="文字大小">${[['small','小'],['default','默认'],['large','大'],['xlarge','特大']].map(([value,label],index)=>`<button type="button" data-text-size="${value}" aria-pressed="${textSize===value}"><i data-lucide="type" aria-hidden="true" style="width:${12+index*2}px;height:${12+index*2}px"></i><span>${label}</span></button>`).join('')}</div>`);
    preferences.querySelector('.theme-options').closest('.preference-row').after(textRow);
    textRow.addEventListener('click',event=>{
      const button=event.target.closest('[data-text-size]');if(!button)return;
      applyTextSize(button.dataset.textSize);
      try {localStorage.setItem('ssh-hold-text-size',textSize);} catch {}
      textRow.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item.dataset.textSize===textSize)));
    });
    for (const [source, target] of [[document.querySelector('.theme-control .language-menu'), '.theme-options'], [document.querySelector('.language-control>.language-menu'), '.locale-options']]) {
      if (!source) continue;
      for (const original of source.querySelectorAll('button')) {
        const button = original.cloneNode(true); button.removeAttribute('role');
        button.onclick = () => original.click(); preferences.querySelector(target).append(button);
        const sync = () => button.setAttribute('aria-pressed', String(original.getAttribute('aria-checked') === 'true'));
        new MutationObserver(sync).observe(original, {attributes:true,attributeFilter:['aria-checked']}); sync();
      }
    }
    for (const section of preferences.querySelectorAll('.preferences-section')) {
      const group = document.createElement('div'); group.className = 'settings-group';
      section.querySelector('h2').after(group);
      for (const row of [...section.querySelectorAll('.preference-row')]) group.append(row);
    }
    const describe = (title, description) => {
      const heading = [...preferences.querySelectorAll('.preference-row h3')].find(item => item.textContent === I18n.t(title));
      const copy = document.createElement('div'); copy.className = 'setting-copy';
      heading.before(copy); copy.append(heading);
      const detail = document.createElement('p'); detail.textContent = I18n.t(description); copy.append(detail);
    };
    describe('主题','选择应用的外观主题。');
    describe('文字大小','调整应用的基础字号。');
    describe('语言','选择界面的显示语言。');
    describe('刷新设置','按所选频率自动更新通道状态，关闭后仍可手动刷新。');
    describe('修改密码','修改 Web 管理台的登录密码。');
    describe('退出登录','结束当前登录会话。');
    const inlineRefresh = document.createElement('form'); inlineRefresh.className = 'inline-refresh';
    inlineRefresh.innerHTML = `<div class="refresh-options" role="group" aria-label="${I18n.t('刷新设置')}">${[[0,'关闭'],[5,'5秒'],[10,'10秒'],[30,'30秒'],[60,'1分钟']].map(([value,label])=>`<button type="button" data-seconds="${value}" aria-pressed="false">${I18n.t(label)}</button>`).join('')}</div><p class="setting-feedback" role="status"></p>`;
    preferences.querySelector('[data-setting=refresh]').replaceWith(inlineRefresh);
    let loadingRefresh=false, savingRefresh=false;
    const refreshFeedback=inlineRefresh.querySelector('.setting-feedback');
    const refreshOptions=[...inlineRefresh.querySelectorAll('button')];
    const disableRefresh=disabled=>refreshOptions.forEach(button=>button.disabled=disabled);
    const selectRefresh=seconds=>refreshOptions.forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.seconds)===seconds)));
    async function loadRefresh() {
      if(loadingRefresh||savingRefresh)return;loadingRefresh=true;
      disableRefresh(true);
      try {const result=await call('/api/settings/refresh');selectRefresh(result.seconds);refreshFeedback.textContent='';}
      catch(error){refreshFeedback.textContent=error.message;}
      finally{loadingRefresh=false;disableRefresh(false);}
    }
    inlineRefresh.onsubmit=event=>event.preventDefault();
    inlineRefresh.onclick=async event=>{
      const button=event.target.closest('[data-seconds]');
      if(!button||savingRefresh||loadingRefresh)return;savingRefresh=true;
      disableRefresh(true);refreshFeedback.textContent='';
      try {const result=await call('/api/settings/refresh',{seconds:Number(button.dataset.seconds)});selectRefresh(result.seconds);refreshFeedback.textContent='';}
      catch(error){refreshFeedback.textContent=error.message;refreshFeedback.classList.remove('success');}
      finally{savingRefresh=false;disableRefresh(false);}
    };
    const inlinePassword=document.createElement('form');inlinePassword.className='inline-password';
    inlinePassword.innerHTML=I18n.html('<label>新密码<input name="password" type="password" required minlength="8" maxlength="256" autocomplete="new-password" placeholder="至少 8 个字符"></label><div class="setting-controls"><p class="setting-feedback" role="status"></p><button type="submit" class="primary">保存密码</button></div>');
    preferences.querySelector('[data-setting=password]').replaceWith(inlinePassword);
    const passwordRow=inlinePassword.closest('.preference-row');
    passwordRow.classList.add('password-setting-row');
    const passwordSave=inlinePassword.querySelector('button[type=submit]');
    passwordSave.classList.replace('primary','secondary');
    const passwordInput=inlinePassword.querySelector('input');
    passwordInput.setAttribute('aria-label',I18n.t('新密码'));
    const passwordLabel=passwordInput.closest('label');
    passwordLabel.replaceWith(passwordInput);
    inlinePassword.querySelector('.setting-controls').prepend(passwordInput);
    inlinePassword.append(inlinePassword.querySelector('.setting-feedback'));
    let savingPassword=false;
    inlinePassword.onsubmit=async event=>{
      event.preventDefault();if(savingPassword)return;
      const body=Object.fromEntries(new FormData(inlinePassword)),feedback=inlinePassword.querySelector('.setting-feedback');feedback.textContent='';
      savingPassword=true;inlinePassword.querySelector('button').disabled=true;
      try{await call('/api/auth/password',body);inlinePassword.reset();location.reload();}
      catch(error){feedback.textContent=error.message;}
      finally{savingPassword=false;inlinePassword.querySelector('button').disabled=false;}
    };
    const lockChoices=[[0,'关闭'],[30,'30秒'],[60,'1分钟'],[300,'5分钟'],[600,'10分钟']];
    let lockTimeout=0;
    try { const saved=Number(localStorage.getItem('ssh-hold-lock-timeout')); if (lockChoices.some(([value])=>value===saved)) lockTimeout=saved; } catch {}
    const lockRow=document.createElement('div'); lockRow.className='preference-row';
    lockRow.innerHTML=I18n.html(`<div class="setting-copy"><h3>锁屏</h3><p>无操作达到所选时间后退出登录，需要重新输入密码。关闭后仍保留 12 小时登录期限。</p></div><div class="refresh-options" role="group" aria-label="锁屏">${lockChoices.map(([value,label])=>`<button type="button" data-lock="${value}" aria-pressed="${lockTimeout===value}">${label}</button>`).join('')}</div>`);
    passwordRow.after(lockRow);
    lockRow.addEventListener('click', event => {
      const button=event.target.closest('[data-lock]'); if (!button) return;
      lockTimeout=Number(button.dataset.lock);
      lockRow.querySelectorAll('[data-lock]').forEach(item=>item.setAttribute('aria-pressed', String(Number(item.dataset.lock)===lockTimeout)));
      try { localStorage.setItem('ssh-hold-lock-timeout', String(lockTimeout)); } catch {}
      window.Session?.setLockTimeout(lockTimeout);
    });
    preferences.querySelector('[data-setting=logout]').onclick=()=>area.querySelector('[data-action=logout]').click();
    const serviceSection=document.createElement('section');serviceSection.className='preferences-section';
    serviceSection.innerHTML=I18n.html('<h2>系统</h2><div class="settings-group"><div class="preference-row"><div class="setting-copy"><h3>服务端口</h3><p>检测端口占用情况，保存后自动重启 Web 服务并跳转到新地址。Web 终端会断开，SSH 保活通道不受影响。</p><p class="service-active"></p></div><form class="service-port-form"><div class="setting-controls"><input name="port" type="number" min="1024" max="65535" required aria-label="服务端口"><button type="button" class="secondary" data-service="check">检测</button><button type="submit" class="secondary">保存</button></div><p class="setting-feedback" role="status"></p></form></div><div class="preference-row"><div class="setting-copy"><h3>自动选择可用端口</h3><p>配置端口被占用时，自动选择其他可用端口；与端口配置一起保存。</p></div><label class="service-switch"><input type="checkbox" name="autoSelect" role="switch" aria-label="自动选择可用端口"><span aria-hidden="true"></span></label></div></div>');
    preferences.querySelector('.preferences-version').before(serviceSection);
    const agentSkillsSettings = document.createElement('div'); agentSkillsSettings.className = 'agent-skills-settings';
    serviceSection.append(agentSkillsSettings);
    const refreshRow=inlineRefresh.closest('.preference-row');
    const channelSection=refreshRow.closest('.preferences-section');
    serviceSection.querySelector('.settings-group').append(refreshRow);
    channelSection.remove();
    const serviceForm=serviceSection.querySelector('form'),portInput=serviceForm.elements.port,autoPort=serviceSection.querySelector('[name=autoSelect]'),serviceFeedback=serviceForm.querySelector('.setting-feedback');
    const serviceToast=document.createElement('div');serviceToast.className='service-toast';serviceToast.hidden=true;serviceToast.setAttribute('role','status');document.body.append(serviceToast);
    let toastTimer;
    function notifyService(message,error=false) {
      clearTimeout(toastTimer);serviceToast.replaceChildren();
      const icon=document.createElement('i');icon.dataset.lucide=error?'circle-alert':'circle-check';icon.setAttribute('aria-hidden','true');
      const text=document.createElement('span');text.textContent=message;serviceToast.append(icon,text);serviceToast.classList.toggle('is-error',error);serviceToast.hidden=false;lucide.createIcons();
      toastTimer=setTimeout(()=>{serviceToast.hidden=true;},4500);
    }
    const backupRow = document.createElement('div'); backupRow.className = 'preference-row backup-setting-row';
    backupRow.innerHTML = I18n.html('<div class="setting-copy"><h3>配置备份</h3><p>导出全部配置、通道及连接凭据为加密文件。导入会覆盖当前配置，端口配置在下次启动时生效。</p></div><form class="backup-controls"><input type="password" name="password" minlength="8" maxlength="256" required autocomplete="new-password" aria-label="备份密码" placeholder="备份密码（至少 8 个字符）"><div class="setting-controls"><button type="button" class="secondary" data-backup="export"><i data-lucide="download"></i>导出配置</button><button type="button" class="secondary" data-backup="import"><i data-lucide="upload"></i>导入配置</button></div><input type="file" accept=".json,application/json" hidden></form>');
    serviceSection.querySelector('.settings-group').append(backupRow);
    const backupForm = backupRow.querySelector('form'), backupFile = backupRow.querySelector('[type=file]');
    const preferenceKeys = ['ssh-hold-language', 'ssh-hold-theme', 'ssh-hold-text-size', 'ssh-hold-lock-timeout', 'channelPageSize'];
    let backupBusy = false;
    const lockBackup = busy => { backupBusy = busy; backupRow.querySelectorAll('input,button').forEach(item => { item.disabled = busy; }); };
    backupForm.onsubmit = event => event.preventDefault();
    backupRow.querySelector('[data-backup=export]').onclick = async () => {
      if (backupBusy || !backupForm.reportValidity()) return;
      lockBackup(true);
      try {
        const desktopInvoke = window.__TAURI__?.core?.invoke;
        const filename = `ssh-hold-deck-backup-${new Date().toISOString().slice(0, 10)}.json`;
        const handle = !desktopInvoke && window.showSaveFilePicker ? await window.showSaveFilePicker({ suggestedName: filename, types: [{ description: 'SSH Hold Deck backup', accept: { 'application/json': ['.json'] } }] }) : null;
        const preferences = {};
        for (const key of preferenceKeys) { const value = localStorage.getItem(key); if (value !== null) preferences[key] = value; }
        const desktop = window.__TAURI__?.core?.invoke ? await window.__TAURI__.core.invoke('desktop_settings', { settings: null }) : null;
        const backup = await call('/api/settings/backup/export', { password: backupForm.elements.password.value, preferences, desktop });
        const contents = JSON.stringify(backup, null, 2);
        if (desktopInvoke) {
          if (!await desktopInvoke('desktop_save_backup', { contents })) return;
        } else if (handle) {
          const writable = await handle.createWritable();
          try { await writable.write(contents); await writable.close(); }
          catch (error) { await writable.abort().catch(() => {}); throw error; }
        } else {
          const blob = new Blob([contents], { type: 'application/json' });
          const url = URL.createObjectURL(blob), link = document.createElement('a');
          link.href = url; link.download = filename;
          document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
        }
        notifyService(I18n.t('备份文件已导出，请妥善保管备份密码')); backupForm.elements.password.value = '';
      } catch (error) { if (error.name !== 'AbortError') notifyService(error.message || String(error), true); }
      finally { lockBackup(false); }
    };
    backupRow.querySelector('[data-backup=import]').onclick = () => {
      if (!backupBusy && backupForm.reportValidity()) { backupFile.value = ''; backupFile.click(); }
    };
    backupFile.onchange = async () => {
      const file = backupFile.files[0]; if (!file || backupBusy) return;
      if (file.size > 20 * 1024 * 1024 - 2048) { notifyService(I18n.t('备份文件过大（最大 20MB）'), true); return; }
      if (!await window.showMessage(I18n.t('导入将覆盖全部配置和通道列表，恢复备份中的登录密码，并退出当前登录。是否继续？'), true)) return;
      lockBackup(true);
      try {
        const backup = JSON.parse(await file.text());
        const result = await call('/api/settings/backup/import', { password: backupForm.elements.password.value, backup, confirmed: true });
        let desktopError = false;
        if (result.desktop && window.__TAURI__?.core?.invoke) {
          try { await window.__TAURI__.core.invoke('desktop_settings', { settings: result.desktop }); }
          catch { desktopError = true; }
        }
        try {
          for (const key of preferenceKeys) {
            if (Object.hasOwn(result.preferences, key)) localStorage.setItem(key, result.preferences[key]); else localStorage.removeItem(key);
          }
        } catch { desktopError = true; }
        if (desktopError) await window.showMessage(I18n.t('服务配置和通道已还原，部分本机偏好未能恢复，请重新设置。'));
        notifyService(I18n.t('配置已还原，请使用备份中的登录密码重新登录。端口配置在下次启动时生效。'));
        setTimeout(() => location.reload(), 1800);
      } catch (error) { notifyService(error instanceof SyntaxError ? I18n.t('备份文件格式无效') : error.message, true); lockBackup(false); }
    };
    let serviceBusy=false;
    const updateRow = preferences.querySelector('.preferences-version');
    updateRow.className = 'preferences-about';
    updateRow.innerHTML = I18n.html('<div class="about-identity"><img src="/assets/ssh-hold-deck-icon.svg" width="44" height="44" alt=""><div class="setting-copy"><h3>SSH Hold Deck <span class="update-version">v1.2.9</span></h3><p>SSH 通道管理与多标签终端</p><p class="update-feedback" role="status" aria-live="polite"></p><progress hidden aria-label="下载进度"></progress></div></div><div class="about-actions"><button type="button" class="secondary" data-update="check" hidden><i data-lucide="refresh-cw"></i>检查更新</button><button type="button" class="primary" data-update="download" hidden><i data-lucide="download"></i>下载更新</button><button type="button" class="primary" data-update="install" hidden><i data-lucide="rotate-cw"></i>安装并重启</button><a class="secondary about-download" href="https://github.com/jacobs-256/ssh-hold-deck/releases/latest" target="_blank" rel="noopener noreferrer"><i data-lucide="external-link"></i>下载</a><a class="secondary" href="https://github.com/jacobs-256/ssh-hold-deck/issues" target="_blank" rel="noopener noreferrer"><i data-lucide="bug"></i>报告问题</a><a class="secondary" href="https://github.com/jacobs-256/ssh-hold-deck" target="_blank" rel="noopener noreferrer"><i data-lucide="git-fork"></i>GitHub</a></div><details class="about-release-notes" hidden><summary>更新说明</summary><pre class="update-notes"></pre></details>');
    updateRow.querySelector('.about-download').hidden = true;
    updateRow.addEventListener('click', async event => {
      const link = event.target.closest('.about-actions a');
      const invoke = window.__TAURI__?.core?.invoke;
      if (!link || !invoke) return;
      event.preventDefault();
      try { await invoke('desktop_open_link', { url: link.href }); }
      catch (error) { await window.showMessage(String(error)); }
    });
    if (window.__TAURI__?.core?.invoke) {
      const invoke = window.__TAURI__.core.invoke;
      const updateFeedback = updateRow.querySelector('.update-feedback');
      updateRow.querySelector('[data-update="check"]').hidden = false;
      const updateProgress = updateRow.querySelector('progress');
      let updateBusy = false;
      const renderUpdate = status => {
        updateRow.querySelector('.update-version').textContent = `v${status.currentVersion}`;
        updateRow.querySelector('[data-update="check"]').hidden = ['available', 'downloading', 'ready'].includes(status.phase);
        updateRow.querySelector('[data-update="download"]').hidden = status.phase !== 'available';
        updateRow.querySelector('[data-update="install"]').hidden = status.phase !== 'ready';
        const notes = updateRow.querySelector('.update-notes');
        notes.textContent = status.notes || '';
        updateRow.querySelector('.about-release-notes').hidden = !status.notes;
        updateProgress.hidden = status.phase !== 'downloading';
        if (status.total) { updateProgress.max = status.total; updateProgress.value = status.downloaded; }
        else updateProgress.removeAttribute('value');
        const messages = { available: '发现新版本', current: '当前已是最新版本', downloading: '正在下载更新…', ready: '更新已下载并通过签名验证' };
        updateFeedback.textContent = I18n.t(!status.configured ? '当前构建未配置在线更新，请手动下载' : messages[status.phase] || '');
        if (status.phase === 'available' && status.version) updateFeedback.textContent += ` v${status.version}`;
        updateFeedback.classList.toggle('update-available', status.phase === 'available');
        updateRow.querySelector('.about-download').hidden = !['available', 'ready'].includes(status.phase);
        updateRow.querySelectorAll('button').forEach(button => { button.disabled = updateBusy || !status.configured; });
      };
      const runUpdate = async (action, automatic = false) => {
        if (updateBusy) return;
        if (action === 'install' && !await window.showMessage(I18n.t('安装更新将关闭应用和全部 Web 终端，请先保存正在进行的工作。是否安装并重启？'), true)) return;
        updateBusy = true;
        updateRow.querySelectorAll('button').forEach(button => { button.disabled = true; });
        updateFeedback.textContent = I18n.t(action === 'check' ? '正在检查更新…' : action === 'download' ? '正在下载更新…' : '正在安装更新…');
        let polling = false;
        const timer = action === 'download' ? setInterval(async () => {
          if (polling) return;
          polling = true;
          try { renderUpdate(await invoke('desktop_update', { action: 'status' })); } catch {} finally { polling = false; }
        }, 500) : null;
        try {
          const status = await invoke('desktop_update', { action });
          updateBusy = false; renderUpdate(status);
          if (action === 'check') {
            try { localStorage.setItem('ssh-hold-update-checked', String(Date.now())); } catch {}
            if (automatic && status.phase === 'available') await window.showMessage(`${I18n.t('发现新版本')} v${status.version}。${I18n.t('请到设置中下载更新')}`);
          }
        } catch (error) {
          updateBusy = false;
          try { renderUpdate(await invoke('desktop_update', { action: 'status' })); } catch {}
          updateFeedback.textContent = `${I18n.t('更新失败，请重试或手动下载')}: ${String(error)}`;
        } finally { if (timer) clearInterval(timer); }
      };
      updateRow.addEventListener('click', event => {
        const button = event.target.closest('[data-update]');
        if (button) runUpdate(button.dataset.update);
      });
      invoke('desktop_update', { action: 'status' }).then(status => {
        renderUpdate(status);
        let lastCheck = 0;
        try { lastCheck = Number(localStorage.getItem('ssh-hold-update-checked')) || 0; } catch {}
        if (status.configured && Date.now() - lastCheck > 86400000) setTimeout(() => runUpdate('check', true), 5000);
      }).catch(error => { updateFeedback.textContent = String(error); });
      const desktopRows = document.createElement('div');
      desktopRows.style.display = 'contents';
      desktopRows.innerHTML = I18n.html('<div class="preference-row"><div class="setting-copy"><h3>关闭行为</h3><p>选择点击窗口关闭按钮后的应用行为。</p></div><div class="desktop-close-options theme-options" role="group" aria-label="关闭行为"><button type="button" class="secondary" data-close="ask">每次询问</button><button type="button" class="secondary" data-close="tray">最小化到托盘</button><button type="button" class="secondary" data-close="quit">退出应用</button></div></div><div class="preference-row"><div class="setting-copy"><h3>托盘图标</h3><p>在系统托盘中显示图标，便于快速执行显示和退出操作。</p></div><label class="service-switch"><input type="checkbox" role="switch" aria-label="托盘图标"><span aria-hidden="true"></span></label></div>');
      const trayToggle = desktopRows.querySelector('input');
      const desktopFeedback = document.createElement('p');
      desktopFeedback.setAttribute('role', 'status');
      desktopFeedback.hidden = true;
      serviceSection.querySelector('.settings-group').append(desktopRows, desktopFeedback);
      desktopRows.querySelectorAll('button,input').forEach(control => { control.disabled = true; });
      let desktopSettings;
      const syncDesktop = () => {
        trayToggle.checked = desktopSettings.trayEnabled;
        desktopRows.querySelectorAll('[data-close]').forEach(button => {
          button.setAttribute('aria-pressed', String(button.dataset.close === desktopSettings.closeBehavior));
          button.disabled = button.dataset.close === 'tray' && !desktopSettings.trayEnabled;
        });
      };
      const saveDesktop = async settings => {
        desktopRows.querySelectorAll('button,input').forEach(control => { control.disabled = true; });
        try { desktopSettings = await invoke('desktop_settings', { settings }); }
        catch (error) { notifyService(String(error), true); }
        finally { trayToggle.disabled = false; syncDesktop(); }
      };
      desktopRows.addEventListener('click', event => {
        const button = event.target.closest('[data-close]');
        if (button) saveDesktop({ ...desktopSettings, closeBehavior: button.dataset.close });
      });
      trayToggle.onchange = () => saveDesktop({ ...desktopSettings, trayEnabled: trayToggle.checked,
        closeBehavior: !trayToggle.checked && desktopSettings.closeBehavior === 'tray' ? 'ask' : desktopSettings.closeBehavior });
      invoke('desktop_settings', { settings: null }).then(settings => {
        desktopSettings = settings;
        desktopRows.querySelectorAll('button,input').forEach(control => { control.disabled = false; });
        syncDesktop();
      }).catch(error => { desktopFeedback.textContent = String(error); desktopFeedback.hidden = false; });
    }
    const lockService=locked=>{serviceBusy=locked;serviceForm.querySelectorAll('input,button').forEach(item=>item.disabled=locked);autoPort.disabled=locked;};
    async function loadService() {
      if(serviceBusy)return;lockService(true);
      try {const result=await call('/api/settings/service');portInput.value=result.port;autoPort.checked=result.autoSelect;serviceSection.querySelector('.service-active').textContent=I18n.t('当前服务端口')+': '+result.activePort;serviceFeedback.textContent='';}
      catch(error){notifyService(error.message,true);}
      finally{lockService(false);}
    }
    const inspectPort=async(showResult=true)=>{
      const result=await call('/api/settings/service/check',{port:Number(portInput.value)});
      const owners=(result.owners||[]).map(owner=>`${owner.command||I18n.t('未知进程')} (PID ${owner.pid})`).join(', ');
      const message=result.available?I18n.t(result.current?'当前应用正在使用此端口，可继续使用':'端口可用'):I18n.t('端口已被占用')+(owners?': '+owners:' — '+I18n.t('无法读取占用进程详情'));
      if(showResult||!result.available&&!autoPort.checked)notifyService(message,!result.available);return result;
    };
    serviceForm.querySelector('[data-service=check]').onclick=async()=>{
      if(serviceBusy||!serviceForm.reportValidity())return;lockService(true);
      try{await inspectPort();}catch(error){notifyService(error.message,true);}finally{lockService(false);}
    };
    serviceForm.onsubmit=async event=>{
      event.preventDefault();if(serviceBusy)return;
      const requestedPort=Number(portInput.value),fallback=autoPort.checked;lockService(true);
      try {
        const result=await inspectPort(false);
        if(!result.available&&!fallback){serviceFeedback.classList.remove('success');return;}
        const saved=await call('/api/settings/service',{port:requestedPort,autoSelect:fallback});
        const destination=new URL(location.href);destination.port=String(saved.activePort);destination.hash='/settings';
        const portChanged=destination.origin!==location.origin;
        notifyService(I18n.t(portChanged?'服务已重启，正在跳转…':'服务配置已保存'));
        if(portChanged)setTimeout(()=>location.assign(destination.href),1200);
        else {serviceSection.querySelector('.service-active').textContent=I18n.t('当前服务端口')+': '+saved.activePort;}
      }catch(error){notifyService(error.message,true);}
      finally{lockService(false);}
    };
    portInput.addEventListener('input',()=>{serviceFeedback.textContent='';});
    const setPreferences = open => {
      window.dispatchEvent(new Event('leave-dashboard'));
      preferences.hidden = !open; document.querySelector('main>.workspace').hidden = open; document.querySelector('main>header').hidden = open;
      if(open){loadRefresh();loadService();window.dispatchEvent(new Event('check-cli'));window.dispatchEvent(new Event('check-agent-skills'));}
      else inlinePassword.reset();
      toggle.classList.toggle('active', open); toggle.setAttribute('aria-current', open ? 'page' : 'false');
      if (open) channelMenu.querySelectorAll('button').forEach(button => {button.classList.remove('active');button.setAttribute('aria-pressed','false');});
      else syncNavigation();
    };
    toggle.onclick = () => { location.hash='/settings'; setPreferences(true); };
    channelMenu.addEventListener('click', () => setPreferences(false));
    toggle.removeAttribute('aria-haspopup'); toggle.removeAttribute('aria-expanded');
    lucide.createIcons();
  }
  async function start() {
    let authenticated = false;
    try {
      await import('/session.js');
      const state = await call('/api/auth/status');
      authenticated = state.authenticated;
      if (!state.authenticated) { showLogin(state.configured); return; }
      window.Session.activate();
      for (const src of ['/terminal.js', '/jumpserver-ui.js', '/app.js']) {
        await new Promise((resolve, reject) => { const script = document.createElement('script'); script.src = src; script.onload = resolve; script.onerror = reject; document.body.append(script); });
      }
      settings();
      await new Promise((resolve,reject) => { const script = document.createElement('script'); script.src = '/dashboard.js'; script.onload=resolve;script.onerror=reject;document.body.append(script); });
      document.body.classList.remove('auth-locked');
      if (location.hash.split('?')[0] === '#/settings') {
        const heading=document.querySelector('.preferences-heading h1');
        heading.tabIndex=-1;
        heading.focus({preventScroll:true});
      }
    } catch (error) {
      I18n.mountPicker(login);
      if (!login.open) login.showModal();
      login.querySelector('.error').textContent = I18n.t(authenticated ? '页面资源加载失败，请重新加载或重启服务' : '无法读取登录状态，请刷新页面重试') + (error.message ? ` (${error.message})` : '');
      retryLogin.hidden = false;
      loginForm.querySelector('[type=submit]').disabled = true;
    }
  }
  start();
})();
