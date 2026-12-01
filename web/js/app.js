/* Nuvra — app shell: theme, routing, sidebar, search and shortcuts. */
(function (N) {
  'use strict';
  const { esc, icon, $, $$, toast, menu, logoMark } = N;
  N.ui = Object.assign({ view: 'chat', chatId: null, pending: [], sbOpen: window.innerWidth >= 900, mobileSb: false }, N.ui || {});
  const app = $('#app');
  const isMobile = () => window.innerWidth < 900;

  // temporary chats never survive a reload
  N.S.chats = N.S.chats.filter((c) => !c.temp);

  /* ---------- theme ---------- */
  N.applyTheme = function () {
    const s = N.S.settings;
    let mode = s.theme;
    if (mode === 'system') {
      const host = document.documentElement.getAttribute('data-theme');
      mode = host === 'dark' || host === 'light' ? host : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    }
    const root = document.documentElement;
    root.dataset.mode = mode; root.dataset.density = s.density;
    app.dataset.mode = mode;
    root.style.setProperty('--accent', s.accent);
    root.style.fontSize = s.fontSize + 'px';
    if (window.NuvraAndroid && window.NuvraAndroid.setBars) { try { window.NuvraAndroid.setBars(mode === 'dark'); } catch (e) { /* ignore */ } }
  };
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', N.applyTheme);
  new MutationObserver(N.applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* ---------- navigation ---------- */
  N.go = function (view, opts = {}) {
    N.closeMenu();
    if (view !== 'chat' && !opts.keepChat) { /* keep chat id so returning is easy */ }
    N.ui.view = view;
    if (isMobile()) N.ui.mobileSb = false;
    if (view !== 'chat' && window.innerWidth < 1100) N.ui.canvasId = null;
    N.render();
    const v = $('#view'); if (v) v.scrollTop = 0;
  };
  N.newChat = function (opts = {}) {
    N.ui.chatId = null; N.ui.newProjectId = opts.projectId || null; N.ui.newBotId = opts.botId || null;
    N.ui.canvasId = null; N.ui.draft = ''; N.ui.pending = [];
    N.go('chat');
  };
  N.openChat = function (id) {
    const c = N.chatById(id); if (!c) return;
    N.ui.chatId = id; N.ui.newProjectId = null; N.ui.newBotId = null; N.ui.draft = ''; N.ui.temp = !!c.temp;
    const art = [...c.messages].reverse().find((m) => m.artifactId);
    N.ui.canvasId = art && window.innerWidth >= 1100 && N.ui.canvasId && N.artifactById(N.ui.canvasId) && N.artifactById(N.ui.canvasId).chatId === id ? N.ui.canvasId : null;
    N.go('chat', { keepChat: true });
  };
  N.logout = function () { N.S.loggedIn = false; N.save(); N.ui = { view: 'chat', pending: [], sbOpen: !isMobile() }; N.render(); toast('Logged out'); };
  N.toggleSidebar = function () {
    if (isMobile()) N.ui.mobileSb = !N.ui.mobileSb; else N.ui.sbOpen = !N.ui.sbOpen;
    const sh = $('.shell'); if (!sh) return;
    sh.classList.toggle('sb-closed', !N.ui.sbOpen); sh.classList.toggle('sb-mobile-open', !!N.ui.mobileSb);
    renderTop();
  };

  /* ---------- render ---------- */
  N.render = function () {
    N.applyTheme();
    if (!N.S.loggedIn) { app.innerHTML = ''; N.renderLogin(app); return; }
    if (!$('.shell', app)) {
      app.innerHTML = `<div class="shell">
        <aside class="sidebar" id="sidebar" aria-label="Sidebar"></aside>
        <div class="scrim" id="scrim"></div>
        <main class="main"><header class="topbar" id="topbar"><button class="ib" id="sb-toggle" aria-label="Toggle sidebar">${icon('sidebar')}</button><div id="top-slot" class="top-slot"></div><button class="ib tb-new" id="tb-new" aria-label="New chat" title="New chat">${icon('newchat')}</button></header><div class="view" id="view"></div></main>
        <section class="canvas" id="canvas" hidden aria-label="Canvas"></section></div>`;
      $('#sb-toggle', app).onclick = N.toggleSidebar;
      $('#scrim', app).onclick = N.toggleSidebar;
      $('#tb-new', app).onclick = () => N.newChat();
    }
    const sh = $('.shell', app);
    sh.classList.toggle('sb-closed', !N.ui.sbOpen); sh.classList.toggle('sb-mobile-open', !!N.ui.mobileSb);
    N.renderSidebar();
    const view = $('#view', app); view.className = 'view';
    const fn = N.views[N.ui.view] || N.views.chat;
    const ts = $('#top-slot', app);
    fn(view, ts);
    if ((N.WS_VIEWS || []).includes(N.ui.view)) {
      const b = document.createElement('button'); b.className = 'btn ghost sm ws-back'; b.innerHTML = icon('chevLeft', 16) + '<span>Settings</span>';
      b.onclick = () => N.go('settings'); ts.insertBefore(b, ts.firstChild);
    }
    renderTop();
    N.renderCanvas();
  };
  function renderTop() {
    const t = $('#sb-toggle'); if (!t) return;
    const hidden = isMobile() ? !N.ui.mobileSb : !N.ui.sbOpen;
    t.innerHTML = icon(isMobile() ? 'menu' : 'sidebar');
    t.setAttribute('aria-label', hidden ? 'Open sidebar' : 'Close sidebar');
    t.style.display = !isMobile() && N.ui.sbOpen ? 'none' : '';
    const cb = $('#canvas-btn'); if (cb) cb.classList.toggle('on', !!N.ui.canvasId);
  }
  N.renderTopOnly = renderTop;

  /* ---------- sidebar ---------- */
  N.renderSidebar = function () {
    const sb = $('#sidebar'); if (!sb) return;
    const keepScroll = ($('.sb-scroll', sb) || {}).scrollTop || 0;
    const chats = N.S.chats.filter((c) => !c.archived && !c.temp).sort((a, b) => b.updatedAt - a.updatedAt);
    const pinned = chats.filter((c) => c.pinned);
    const rest = chats.filter((c) => !c.pinned && !c.folderId);
    const groups = {};
    rest.forEach((c) => { const g = N.dateGroup(c.updatedAt); (groups[g] = groups[g] || []).push(c); });
    const item = (c) => `<div class="chat-item ${N.ui.view === 'chat' && N.ui.chatId === c.id ? 'active' : ''}" data-chat="${c.id}" role="button" tabindex="0">
      ${c.botId ? `<span class="avatar" style="width:18px;height:18px;font-size:.55rem;border-radius:5px;background:${(N.botById(c.botId) || {}).color || '#888'}">${esc(N.initials((N.botById(c.botId) || {}).name || 'B')).slice(0, 1)}</span>` : ''}
      <span class="t">${esc(c.title)}</span>
      ${N.ui.streaming && N.ui.streaming.chatId === c.id ? '<span class="typing" style="padding:0"><i></i><i></i><i></i></span>' : ''}
      <button class="ib sm more" data-cm="${c.id}" aria-label="Options for ${esc(c.title)}">${icon('dots', 16)}</button></div>`;
    const nav = [['projects', 'project', 'Projects']];
    const navCount = {};
    const plan = N.planById(N.S.plan);
    const nextPlan = N.S.plan === 'free' ? 'Pro' : N.S.plan === 'pro' ? 'Max' : plan.name;
    sb.innerHTML = `<div class="sb-head"><span class="logo">${logoMark(28)}<span>Nuvra</span></span><button class="ib" id="sb-close" aria-label="Close sidebar">${icon('sidebar')}</button></div>
      <div class="sb-new"><button class="btn" id="sb-newchat">${icon('newchat', 18)}New chat<span class="kbd" style="margin-left:auto">Ctrl Shift O</span></button></div>
      <nav class="sb-nav" aria-label="Main">
        <button class="nav-item" id="sb-search">${icon('search', 18)}Search chats<span class="kbd">Ctrl K</span></button>
        ${nav.map(([v, ic, n]) => `<button class="nav-item ${N.ui.view === v || (v === 'projects' && N.ui.view === 'project') ? 'active' : ''}" data-nav="${v}">${icon(ic, 18)}${n}${navCount[v] ? `<span class="nb">${navCount[v]}</span>` : ''}</button>`).join('')}
      </nav>
      <div class="sb-scroll">
        ${pinned.length ? `<div class="sb-group"><div class="sb-label">Pinned</div>${pinned.map(item).join('')}</div>` : ''}
        <div class="sb-group"><div class="sb-label">Folders<button class="ib sm" id="sb-newfolder" aria-label="New folder">${icon('plus', 15)}</button></div>
          ${N.S.folders.map((f) => { const fc = chats.filter((c) => c.folderId === f.id && !c.pinned); return `<button class="folder-row" data-folder="${f.id}" aria-expanded="${!!f.open}">${icon(f.open ? 'chevDown' : 'chevRight', 15)}${icon('folder', 16)}<span class="t">${esc(f.name)}</span><span class="small muted">${fc.length}</span><span class="ib sm more" data-fm="${f.id}" role="button" aria-label="Folder options" tabindex="0">${icon('dots', 15)}</span></button>${f.open ? `<div class="folder-kids">${fc.map(item).join('') || '<div class="small muted" style="padding:4px 10px">Empty</div>'}</div>` : ''}`; }).join('')}
        </div>
        ${['Today', 'Yesterday', 'Previous 7 days', 'Previous 30 days', 'Older'].filter((g) => groups[g]).map((g) => `<div class="sb-group"><div class="sb-label">${g}</div>${groups[g].map(item).join('')}</div>`).join('')}
        ${!chats.length ? '<p class="small muted" style="padding:16px 10px">No chats yet. Start one above.</p>' : ''}
      </div>
      <div class="sb-foot">
        <button class="me" id="sb-me" aria-haspopup="menu"><span class="avatar" style="background:${N.S.user.color}">${esc(N.initials(N.S.user.name))}</span><span style="flex:1;min-width:0"><span class="n" style="display:block">${esc(N.S.user.name)}</span><span class="p">${esc(plan.name)} plan</span></span></button>
        <button class="plan-pill ${N.S.plan === 'max' || N.S.plan === 'team' ? 'have' : ''}" id="sb-plan" title="${N.S.plan === 'free' || N.S.plan === 'pro' ? 'Upgrade to ' + nextPlan : 'Your plan'}">${icon('crown', 14)}<span>${esc(nextPlan)}</span></button>
        <button class="ib sb-gear" id="sb-settings" aria-label="Settings" title="Settings">${icon('settings', 19)}</button></div>`;
    $('.sb-scroll', sb).scrollTop = keepScroll;
    $('#sb-close', sb).onclick = N.toggleSidebar;
    $('#sb-newchat', sb).onclick = () => N.newChat();
    $('#sb-search', sb).onclick = openSearch;
    $$('[data-nav]', sb).forEach((b) => (b.onclick = () => N.go(b.dataset.nav)));
    $$('[data-chat]', sb).forEach((el) => {
      el.onclick = (e) => { if (e.target.closest('[data-cm]')) return; N.openChat(el.dataset.chat); };
      el.onkeydown = (e) => { if (e.key === 'Enter') el.click(); };
    });
    $$('[data-cm]', sb).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); const row = b.closest('.chat-item'); row.classList.add('menu-open'); N.chatMenu(b, N.chatById(b.dataset.cm), { onClose: () => row.classList.remove('menu-open') }); }));
    $$('[data-folder]', sb).forEach((b) => (b.onclick = (e) => {
      if (e.target.closest('[data-fm]')) return;
      const f = N.S.folders.find((x) => x.id === b.dataset.folder); f.open = !f.open; N.save(); N.renderSidebar();
    }));
    $$('[data-fm]', sb).forEach((b) => (b.onclick = (e) => {
      e.stopPropagation(); const f = N.S.folders.find((x) => x.id === b.dataset.fm);
      menu(b, [
        { label: 'Rename', icon: 'edit', onClick: async () => { const v = await N.promptBox({ title: 'Rename folder', label: 'Folder name', value: f.name }); if (v) { f.name = v; N.save(); N.renderSidebar(); } } },
        { label: 'Delete folder', icon: 'trash', danger: true, onClick: async () => { if (await N.confirmBox({ title: 'Delete folder?', text: 'Chats inside move back to your recent list.', ok: 'Delete', danger: true })) { N.S.folders = N.S.folders.filter((x) => x !== f); N.S.chats.forEach((c) => { if (c.folderId === f.id) c.folderId = null; }); N.save(); N.renderSidebar(); } } }
      ]);
    }));
    $('#sb-newfolder', sb).onclick = async () => { const n = await N.promptBox({ title: 'New folder', label: 'Folder name', ok: 'Create', placeholder: 'e.g. Clients' }); if (n) { N.S.folders.push({ id: N.uid('f'), name: n, open: true }); N.save(); N.renderSidebar(); } };
    $('#sb-plan', sb).onclick = () => N.go('plans');
    $('#sb-settings', sb).onclick = () => N.openSettings();
    $('#sb-me', sb).onclick = (e) => menu(e.currentTarget, [
      { head: N.S.user.email || N.S.user.name },
      { label: 'Settings', icon: 'settings', onClick: () => N.openSettings() },
      { label: 'Personalization', icon: 'feather', onClick: () => N.openSettings('personal') },
      { label: 'Models & API keys', icon: 'cpu', onClick: () => N.openSettings('models') },
      { label: N.S.plan === 'free' || N.S.plan === 'pro' ? 'Upgrade plan' : 'Your plan', icon: 'crown', onClick: () => N.go('plans') },
      '-',
      { label: 'Keyboard shortcuts', icon: 'keyboard', onClick: N.shortcutsModal },
      { label: 'Help and FAQ', icon: 'help', onClick: helpModal },
      '-',
      { label: 'Log out', icon: 'logout', onClick: N.logout }
    ], { above: true });
  };

  N.openSettings = function (tab) {
    N.ui.settingsTab = tab || (window.innerWidth < 760 ? null : 'general');
    N.go('settings');
  };
  function helpModal() {
    N.modal({ title: 'Help', body: `<div class="list">${[['How do I start a chat?', 'Press New chat or Ctrl Shift O, then type your message.'], ['What is a project?', 'A space with its own instructions and files. Chats inside use them as context.'], ['What are bots?', 'Custom assistants with saved instructions and starters. Make your own on the Bots page.'], ['How do I get real AI answers?', 'Open Settings → Models & API, pick Claude, OpenAI or Gemini and paste your own API key. Without a key Nuvra answers in demo mode.'], ['Where are my keys and chats kept?', 'Only on this device. Messages go straight from your device to the AI company you picked.'], ['Where are Bots, Library, Skills and Connectors?', 'Open Settings with the gear at the bottom of the sidebar. They are under Workspace.'], ['Can I make music and videos?', 'Yes. Turn on Create music or Create video from the + menu. Both are made on your device and can be downloaded.']].map(([q, a]) => `<details class="row" style="display:block"><summary style="cursor:pointer;font-weight:600">${q}</summary><p class="muted" style="margin:8px 0 0">${a}</p></details>`).join('')}</div>` });
  }

  /* ---------- search palette ---------- */
  function openSearch() {
    if (isMobile()) { N.ui.mobileSb = false; const sh = $('.shell'); sh && sh.classList.remove('sb-mobile-open'); }
    let sel = 0; let results = [];
    const m = N.modal({ bare: true, cls: 'palette', title: 'Search', body: `<div class="ps">${icon('search')}<input id="sq" placeholder="Search chats and pages" aria-label="Search" autofocus><span class="kbd">Esc</span></div><div class="pr" id="sr"></div>` });
    const inp = $('#sq', m.el), list = $('#sr', m.el);
    const pages = [['New chat', 'newchat', () => N.newChat()], ['Projects', 'project', () => N.go('projects')], ['Bots', 'bot', () => N.go('bots')], ['Library', 'library', () => N.go('library')], ['Scheduled tasks', 'clock', () => N.go('scheduler')], ['Connectors', 'plug', () => N.go('connectors')], ['Skills', 'spark', () => N.go('skills')], ['Plugins', 'puzzle', () => N.go('plugins')], ['Settings', 'settings', () => N.go('settings')], ['Plans', 'star', () => N.go('plans')], ['Billing', 'card', () => N.go('billing')], ['Admin console', 'shield', () => N.go('admin')]];
    const hl = (t, q) => { const e = esc(t); if (!q) return e; const i = t.toLowerCase().indexOf(q); return i < 0 ? e : esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + q.length)) + '</mark>' + esc(t.slice(i + q.length)); };
    const run = () => {
      const q = inp.value.trim().toLowerCase();
      const chats = N.S.chats.filter((c) => !c.temp && !c.archived).map((c) => {
        if (!q) return { c, s: (c.messages[c.messages.length - 1] || {}).content || '' };
        if (c.title.toLowerCase().includes(q)) return { c, s: (c.messages[0] || {}).content || '' };
        const msg = c.messages.find((x) => x.content.toLowerCase().includes(q)); if (!msg) return null;
        const i = msg.content.toLowerCase().indexOf(q); return { c, s: (i > 30 ? '…' : '') + msg.content.slice(Math.max(0, i - 30), i + 80) };
      }).filter(Boolean).sort((a, b) => b.c.updatedAt - a.c.updatedAt).slice(0, 8);
      const pg = pages.filter((p) => !q || p[0].toLowerCase().includes(q)).slice(0, q ? 4 : 3);
      results = [...pg.map((p) => ({ t: 'page', p })), ...chats.map((x) => ({ t: 'chat', x }))];
      sel = Math.min(sel, Math.max(0, results.length - 1));
      list.innerHTML = results.length ? results.map((r, i) => r.t === 'page'
        ? `<button class="pi ${i === sel ? 'sel' : ''}" data-i="${i}">${icon(r.p[1])}<span class="grow">${hl(r.p[0], q)}</span><span class="small muted">Go to</span></button>`
        : `<button class="pi ${i === sel ? 'sel' : ''}" data-i="${i}">${icon('chat')}<span class="grow"><span style="display:block;font-weight:500">${hl(r.x.c.title, q)}</span><span class="s" style="display:block">${hl(r.x.s.replace(/[#*`|>]/g, '').slice(0, 120), q)}</span></span><span class="small muted nowrap">${N.timeAgo(r.x.c.updatedAt)}</span></button>`).join('')
        : '<div class="empty-state">Nothing found.</div>';
      $$('[data-i]', list).forEach((b) => (b.onclick = () => pickR(+b.dataset.i)));
    };
    const pickR = (i) => { const r = results[i]; if (!r) return; m.close(); if (r.t === 'page') r.p[2](); else N.openChat(r.x.c.id); };
    inp.oninput = () => { sel = 0; run(); };
    inp.onkeydown = (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(sel + 1, results.length - 1); run(); $('.pi.sel', list) && $('.pi.sel', list).scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(sel - 1, 0); run(); $('.pi.sel', list) && $('.pi.sel', list).scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); pickR(sel); }
    };
    run(); setTimeout(() => inp.focus(), 20);
  }
  N.openSearch = openSearch;

  /* ---------- Android back button ---------- */
  window.onAndroidBack = function () {
    try {
      if (!N.S.loggedIn) return false;
      if ($('.menu')) { N.closeMenu(); return true; }
      const vm = $('.vmode'); if (vm) { const x = vm.querySelector('[data-close],.vm-close,#vm-close'); if (x) { x.click(); return true; } }
      if (N.closeTopModal()) return true;
      if (N.ui.mobileSb) { N.toggleSidebar(); return true; }
      if (N.ui.canvasId) { N.closeCanvas(); return true; }
      if (N.WS_VIEWS && N.WS_VIEWS.includes(N.ui.view)) { N.openSettings(); return true; }
      if (N.ui.view === 'settings' && window.innerWidth < 760 && N.ui.settingsTab) { N.ui.settingsTab = null; N.render(); return true; }
      if (N.ui.view !== 'chat') { N.go('chat'); return true; }
      return false;
    } catch (e) { return false; }
  };

  /* ---------- keyboard ---------- */
  document.addEventListener('keydown', (e) => {
    if (!N.S.loggedIn) return;
    const mod = e.ctrlKey || e.metaKey; const k = e.key.toLowerCase();
    if (e.key === 'Escape') { if ($('.menu')) { N.closeMenu(); return; } if (N.closeTopModal()) return; if (N.ui.mobileSb) { N.toggleSidebar(); return; } if (N.ui.canvasId && window.innerWidth < 1100) { N.closeCanvas(); return; } }
    if (mod && k === 'k') { e.preventDefault(); if (!$('.palette')) openSearch(); }
    else if (mod && e.shiftKey && k === 'o') { e.preventDefault(); N.closeTopModal(); N.newChat(); }
    else if (mod && k === 'b') { e.preventDefault(); N.toggleSidebar(); }
    else if (mod && k === 'u' && N.ui.view === 'chat') { e.preventDefault(); N.pickFiles(''); }
    else if (mod && k === '/') { e.preventDefault(); N.shortcutsModal(); }
    else if (e.shiftKey && e.key === 'Escape') { const p = $('#prompt'); p && p.focus(); }
  });

  let lastMobile = isMobile();
  window.addEventListener('resize', () => {
    const mob = isMobile();
    if (mob !== lastMobile) { lastMobile = mob; N.ui.mobileSb = false; N.ui.sbOpen = !mob; if (N.S.loggedIn) { const sh = $('.shell'); if (sh) { sh.classList.toggle('sb-closed', !N.ui.sbOpen); sh.classList.remove('sb-mobile-open'); } renderTop(); } }
  });

  // if the page script crashes, show something instead of a blank screen
  window.addEventListener('error', (e) => { if (!app.children.length || $('.boot', app)) app.innerHTML = `<div class="boot">Something went wrong loading Nuvra. ${esc(e.message || '')}</div>`; });

  N.render();
  N.startScheduler && N.startScheduler();
})(window.N);
