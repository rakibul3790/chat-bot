/* Nuvra — Settings, Plans, Billing, Admin console and Login. */
(function (N) {
  'use strict';
  const { esc, uid, icon, $, $$, toast, modal, money, logoMark } = N;
  const plain = (top, title) => { top.innerHTML = `<span class="ttl">${esc(title)}</span>`; };
  const sw = (key, on, label) => `<button class="switch" role="switch" aria-checked="${!!on}" data-sw="${key}" aria-label="${esc(label)}"></button>`;
  const row = (b, s, c) => `<div class="set-row"><div class="l"><b>${b}</b>${s ? `<span>${s}</span>` : ''}</div><div class="c">${c}</div></div>`;
  const getPath = (o, p) => p.split('.').reduce((a, k) => a && a[k], o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

  /* ================= SETTINGS ================= */
  const TABS = [
    ['general', 'General', 'user'], ['appearance', 'Appearance', 'palette'], ['personal', 'Personalization', 'spark'], ['memory', 'Memory', 'brain'],
    ['models', 'Models & API', 'key'], ['tools', 'Tools', 'wrench'], ['data', 'Data controls', 'database'], ['notify', 'Notifications', 'bell'],
    ['shortcuts', 'Shortcuts', 'keyboard'], ['security', 'Security', 'lock'], ['account', 'Account', 'shield']
  ];
  // pages that live inside Settings (opened from here, with a back button)
  const WS = [['bots', 'Bots', 'bot'], ['library', 'Library', 'library'], ['skills', 'Skills', 'spark'], ['plugins', 'Plugins', 'puzzle'], ['connectors', 'Connectors', 'plug'], ['scheduler', 'Scheduled tasks', 'clock'], ['plans', 'Plans', 'crown'], ['billing', 'Billing', 'card'], ['admin', 'Admin console', 'shield']];
  N.WS_VIEWS = WS.map((w) => w[0]);
  const listMode = () => window.innerWidth < 760;
  N.views.settings = function (el, top) {
    plain(top, 'Settings');
    const phoneList = listMode() && !N.ui.settingsTab;
    const tab = N.ui.settingsTab || 'general'; const s = N.S.settings;
    let body = '';
    if (tab === 'general') body = `<h2>General</h2><p class="lead">Your profile and language.</p>
      <div class="set-block" style="display:flex;gap:14px;align-items:center"><span class="avatar" style="width:56px;height:56px;font-size:1.1rem;background:${N.S.user.color}">${esc(N.initials(N.S.user.name))}</span><div class="swatches">${['#3355ff', '#0e9f6e', '#f0533a', '#8b5cf6', '#e0a106', '#475569'].map((c) => `<button class="sw" style="background:${c}" data-ucol="${c}" aria-pressed="${N.S.user.color === c}" aria-label="Avatar colour ${c}"></button>`).join('')}</div></div>
      <div class="set-block"><label class="field"><span>Full name</span><input class="input" data-in="user.name" value="${esc(N.S.user.name)}"></label>
      <label class="field"><span>Email</span><input class="input" type="email" data-in="user.email" value="${esc(N.S.user.email)}"></label>
      <label class="field" style="margin:0"><span>What should Nuvra call you?</span><input class="input" data-in="user.nick" value="${esc(N.S.user.nick || N.S.user.name.split(' ')[0])}"></label></div>
      ${row('Language', 'App language', `<select class="select" data-sel="user.language" style="width:auto">${['English', 'Spanish', 'French', 'German', 'Hindi', 'Arabic', 'Japanese'].map((l) => `<option ${N.S.user.language === l ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}
      ${row('Send with Enter', 'Shift + Enter adds a new line', sw('sendOnEnter', s.sendOnEnter, 'Send with Enter'))}
      ${row('Suggest follow-ups', 'Show ideas for what to ask next', sw('followUps', s.followUps, 'Suggest follow-ups'))}
      ${row('Voice', 'Voice for read aloud', `<select class="select" data-sel="settings.voice" style="width:auto">${['Aria', 'Kai', 'Nova', 'Sol'].map((v) => `<option ${s.voice === v ? 'selected' : ''}>${v}</option>`).join('')}</select>`)}`;
    else if (tab === 'appearance') body = `<h2>Appearance</h2><p class="lead">Make Nuvra look the way you like.</p>
      ${row('Theme', 'System follows your device', `<div class="seg">${[['light', 'sun', 'Light'], ['dark', 'moon', 'Dark'], ['system', 'monitor', 'System']].map(([v, i, l]) => `<button aria-pressed="${s.theme === v}" data-theme-set="${v}">${icon(i, 15)}${l}</button>`).join('')}</div>`)}
      ${row('Accent colour', 'Buttons, links and highlights', `<div class="swatches">${['#3355ff', '#0e9f6e', '#f0533a', '#8b5cf6', '#e0a106', '#0ea5c6'].map((c) => `<button class="sw" style="background:${c}" data-accent="${c}" aria-pressed="${s.accent === c}" aria-label="Accent ${c}"></button>`).join('')}</div>`)}
      ${row('Font size', `${s.fontSize}px`, `<span class="small muted">A</span><input type="range" class="range" min="14" max="19" step="1" value="${s.fontSize}" id="fs" aria-label="Font size"><span class="muted">A</span>`)}
      ${row('Chat density', 'Space between messages', `<div class="seg">${['comfortable', 'compact'].map((v) => `<button aria-pressed="${s.density === v}" data-density="${v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>`)}
      ${row('Always show code', 'Expand code blocks in answers', sw('showCode', s.showCode, 'Always show code'))}`;
    else if (tab === 'personal') body = `<h2>Personalization</h2><p class="lead">Custom instructions apply to every new chat.</p>
      <label class="field"><span>What should Nuvra know about you?</span><textarea class="textarea" data-in="settings.about" maxlength="1500">${esc(s.about)}</textarea></label>
      <label class="field"><span>How should Nuvra respond?</span><textarea class="textarea" data-in="settings.style" maxlength="1500">${esc(s.style)}</textarea></label>
      <div class="chips" style="margin-bottom:14px">${['Concise', 'Friendly', 'Formal', 'Use examples', 'Step by step', 'Bullet points'].map((t) => `<button class="chip" data-addstyle="${t}" aria-pressed="false">+ ${t}</button>`).join('')}</div>
      ${row('Use custom instructions', 'Apply these to new chats', sw('customOn', s.customOn !== false, 'Use custom instructions'))}`;
    else if (tab === 'memory') body = `<h2>Memory</h2><p class="lead">Nuvra remembers useful details across chats. Say "remember that…" in any chat to add one.</p>
      ${row('Saved memories', 'Use and update memories in chats', sw('memoryOn', s.memoryOn, 'Saved memories'))}
      ${row('Reference chat history', 'Use past chats for context', sw('refChats', s.refChats, 'Reference chat history'))}
      <div style="display:flex;gap:8px;margin:16px 0 10px"><input class="input" id="memnew" placeholder="Add a memory, e.g. I prefer metric units"><button class="btn primary" id="memadd">${icon('plus')}Add</button></div>
      <div class="list">${N.S.memories.length ? N.S.memories.map((m) => `<div class="mem-item">${icon('brain', 17)}<div class="grow">${esc(m.text)}<div class="small muted">${N.timeAgo(m.createdAt)}</div></div><button class="ib sm" data-memedit="${m.id}" aria-label="Edit memory">${icon('edit', 15)}</button><button class="ib sm" data-memdel="${m.id}" aria-label="Delete memory">${icon('trash', 15)}</button></div>`).join('') : '<div class="empty-state">No memories yet.</div>'}</div>
      ${N.S.memories.length ? `<button class="btn danger" style="margin-top:14px" id="memclear">${icon('trash', 16)}Clear all memories</button>` : ''}`;
    else if (tab === 'models') {
      const live = N.isLive(); const pid = s.provider; const info = N.PROVIDER_INFO[pid];
      const mm = (s.models && s.models[pid]) || {};
      body = `<h2>Models & API</h2><p class="lead">Connect a real AI with your own API key. Without a key Nuvra answers in demo mode.</p>
      <div class="prov-cards">${[['demo', 'Demo', 'Sample answers, no key needed'], ['anthropic', 'Claude', 'Anthropic'], ['openai', 'OpenAI', 'GPT models'], ['gemini', 'Gemini', 'Google']].map(([id, n, d]) => `<button class="prov ${pid === id ? 'on' : ''}" data-prov="${id}" aria-pressed="${pid === id}"><b>${n}</b><span>${d}</span>${id !== 'demo' && s.apiKeys[id] ? `<i class="dot ok" title="Key saved"></i>` : ''}</button>`).join('')}</div>
      <div class="live-state ${live ? 'on' : ''}">${live ? `${icon('check', 16)}<span>Live: answers come from <b>${esc(info.name)}</b></span>` : pid === 'demo' ? `${icon('info', 16)}<span>Demo mode. Pick a provider and add its key for real answers.</span>` : `${icon('info', 16)}<span>Add your ${esc(info.name)} key below to go live.</span>`}</div>
      ${pid !== 'demo' ? `<div class="set-block">
        <label class="field"><span>${esc(info.full)} API key</span><div style="display:flex;gap:8px"><input class="input" type="password" data-key="${pid}" value="${esc(s.apiKeys[pid] || '')}" placeholder="${info.ph}" autocomplete="off" spellcheck="false"><button class="btn" data-test="${pid}">Test</button></div><small class="hint">Get a key at ${esc(info.keyUrl)}. It is saved only on this device.</small></label>
        <label class="field"><span>Main model</span><input class="input" list="ml" data-model="main" value="${esc(mm.main || '')}" placeholder="${esc(info.main)}"></label>
        <label class="field"><span>Fast model (used by Nuvra Swift)</span><input class="input" list="ml" data-model="fast" value="${esc(mm.fast || '')}" placeholder="${esc(info.fast)}"></label>
        ${info.image ? `<label class="field" style="margin:0"><span>Image model</span><input class="input" list="ml" data-model="image" value="${esc(mm.image || '')}" placeholder="${esc(info.image)}"></label>` : '<p class="hint" style="margin:0">Claude does not make pictures. Images are drawn on your device unless you switch to OpenAI or Gemini.</p>'}
        <datalist id="ml">${(N.ui.modelList && N.ui.modelList[pid] || []).map((m) => `<option value="${esc(m)}">`).join('')}</datalist></div>` : ''}
      ${row('Default model', 'Used for new chats', `<select class="select" data-sel="settings.model" style="width:auto">${N.MODELS.map((m) => `<option value="${m.id}" ${s.model === m.id ? 'selected' : ''} ${N.canUse(m) ? '' : 'disabled'}>${m.name}${N.canUse(m) ? '' : ' (Pro)'}</option>`).join('')}</select>`)}
      ${row('Max answer length', `${s.maxTokens} tokens`, `<input type="range" class="range" min="1024" max="32768" step="1024" value="${s.maxTokens}" data-range="maxTokens" aria-label="Max answer length">`)}
      ${row('Stream answers', 'Show words as they are written', sw('streaming', s.streaming, 'Stream answers'))}
      <p class="hint">Keys never leave this device except to go to the company you picked. Anyone using this device can use them, so don't save keys on a shared device.</p>`;
    }
    else if (tab === 'tools') body = `<h2>Tools</h2><p class="lead">Defaults for new chats. You can switch tools on or off in each chat too.</p>
      ${N.TOOLS.map((t) => row(`<span style="display:inline-flex;gap:8px;align-items:center">${icon(t.icon, 17)}${esc(t.name)}</span>`, esc(t.desc), sw('tools.' + t.id, s.tools[t.id], t.name))).join('')}`;
    else if (tab === 'data') {
      const arch = N.S.chats.filter((c) => c.archived);
      body = `<h2>Data controls</h2><p class="lead">Your chats, your data.</p>
      ${row('Chat history', 'Save new chats to your history', sw('historyOn', s.historyOn, 'Chat history'))}
      ${row('Improve the model for everyone', 'Allow your chats to be used for training', sw('improveModel', s.improveModel, 'Improve the model'))}
      ${row('Export data', 'All chats, projects, bots and settings as a JSON file. API keys are left out.', `<button class="btn" id="exp">${icon('download', 16)}Export</button>`)}
      ${row('Import data', 'Restore from a Nuvra export file', `<button class="btn" id="imp">${icon('upload', 16)}Import</button>`)}
      ${row('Archived chats', `${arch.length} archived`, '')}
      ${arch.length ? `<div class="list" style="margin-bottom:12px">${arch.map((c) => `<div class="row"><div class="grow"><div class="r1">${esc(c.title)}</div><div class="r2">${N.timeAgo(c.updatedAt)}</div></div><button class="btn sm" data-unarch="${c.id}">Restore</button><button class="ib sm" data-delarch="${c.id}" aria-label="Delete">${icon('trash', 15)}</button></div>`).join('')}</div>` : ''}
      ${row('Archive all chats', '', `<button class="btn" id="archall">Archive all</button>`)}
      ${row('Delete all chats', 'This cannot be undone', `<button class="btn danger" id="delall">Delete all</button>`)}`;
    } else if (tab === 'notify') body = `<h2>Notifications</h2><p class="lead">Choose what Nuvra tells you about.</p>
      ${row('Answers ready', 'When a long answer finishes in the background', sw('notify.replies', s.notify.replies, 'Answers ready'))}
      ${row('Scheduled tasks', 'When a task runs or fails', sw('notify.tasks', s.notify.tasks, 'Scheduled tasks'))}
      ${row('Email summaries', 'A weekly summary by email', sw('notify.email', s.notify.email, 'Email summaries'))}
      ${row('Product news', 'New features and tips', sw('notify.product', s.notify.product, 'Product news'))}
      ${row('Security alerts', 'New sign-ins and account changes', sw('notify.security', s.notify.security, 'Security alerts'))}`;
    else if (tab === 'shortcuts') body = `<h2>Keyboard shortcuts</h2><p class="lead">Move faster with your keyboard.</p>${shortcutsHTML()}`;
    else if (tab === 'security') body = `<h2>Security</h2><p class="lead">Keep your account safe.</p>
      ${row('Two-step verification', 'Ask for a code when you sign in', sw('twoFA', s.twoFA, 'Two-step verification'))}
      ${row('Password', 'Last changed 3 months ago', `<button class="btn" id="pw">Change</button>`)}
      <h3 style="margin:22px 0 8px;font-size:1rem">Active sessions</h3>
      <div class="list">${[['This browser', 'Dhaka, Bangladesh · Active now', true], ['Android app', 'Last active 2 days ago', false], ['Windows · Edge', 'Last active 9 days ago', false]].map(([a, b, cur]) => `<div class="row">${icon('monitor')}<div class="grow"><div class="r1">${a}</div><div class="r2">${b}</div></div>${cur ? '<span class="badge good">Current</span>' : '<button class="btn sm" data-revoke>Sign out</button>'}</div>`).join('')}</div>
      <button class="btn danger" style="margin-top:14px" id="outall">Sign out of all other sessions</button>`;
    else if (tab === 'account') body = `<h2>Account</h2><p class="lead">Plan, billing and account options.</p>
      ${row('Plan', esc(N.planById(N.S.plan).name), `<button class="btn" data-go="plans">Change plan</button>`)}
      ${row('Billing', 'Invoices, usage and payment method', `<button class="btn" data-go="billing">Open billing</button>`)}
      ${row('Member since', N.fmtDate(N.S.user.joined), '')}
      ${row('Reset app', 'Delete everything on this device and start over', `<button class="btn" id="reset">Reset</button>`)}
      ${row('Log out', 'Sign out on this device', `<button class="btn" id="logout">Log out</button>`)}
      ${row('Delete account', 'Removes your account and all data', `<button class="btn danger" id="delacc">Delete</button>`)}`;

    const navHTML = `<div class="set-gl">Settings</div>${TABS.map(([id, n, ic]) => `<button class="nav-item ${!phoneList && tab === id ? 'active' : ''}" data-tab="${id}">${icon(ic, 17)}<span class="grow">${n}</span>${phoneList ? icon('chevRight', 16) : ''}</button>`).join('')}
      <div class="set-gl">Workspace</div>${WS.map(([id, n, ic]) => `<button class="nav-item" data-ws="${id}">${icon(ic, 17)}<span class="grow">${n}</span>${icon('chevRight', 16)}</button>`).join('')}`;
    el.innerHTML = phoneList
      ? `<div class="page"><div class="page-h"><div><h1>Settings</h1></div></div><nav class="set-list" aria-label="Settings sections">${navHTML}</nav></div>`
      : `<div class="page"><div class="page-h"><div>${listMode() ? `<button class="btn ghost sm set-back" id="set-back">${icon('chevLeft', 16)}Settings</button>` : '<h1>Settings</h1>'}</div></div><div class="settings ${listMode() ? 'one' : ''}">
      <nav class="set-nav" aria-label="Settings sections">${navHTML}</nav>
      <section class="set-body">${body}</section></div></div>`;
    const bk = $('#set-back', el); if (bk) bk.onclick = () => { N.ui.settingsTab = null; N.render(); };
    $$('[data-ws]', el).forEach((b) => (b.onclick = () => { N.ui.fromSettings = true; N.go(b.dataset.ws); }));
    bindSettings(el);
  };
  function shortcutsHTML() {
    const k = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
    return `<div class="list">${[['Search chats', `${k} K`], ['New chat', `${k} Shift O`], ['Toggle sidebar', `${k} B`], ['Upload files', `${k} U`], ['Show shortcuts', `${k} /`], ['Focus message box', 'Shift Esc'], ['Send message', 'Enter'], ['New line', 'Shift Enter'], ['Close dialog', 'Esc']].map(([a, b]) => `<div class="row"><span class="grow">${a}</span><span>${b.split(' ').map((x) => `<span class="kbd" style="margin-left:4px">${x}</span>`).join('')}</span></div>`).join('')}</div>`;
  }
  N.shortcutsModal = () => modal({ title: 'Keyboard shortcuts', body: shortcutsHTML() });

  function bindSettings(el) {
    const s = N.S.settings;
    $$('[data-tab]', el).forEach((b) => (b.onclick = () => { N.ui.settingsTab = b.dataset.tab; N.render(); }));
    $$('[data-sw]', el).forEach((b) => (b.onclick = () => {
      const k = b.dataset.sw; const v = !(getPath(s, k) ?? (k === 'customOn'));
      setPath(s, k, v); b.setAttribute('aria-checked', v); N.save();
      if (k === 'twoFA' && v) toast('Two-step verification on (demo)');
    }));
    $$('[data-in]', el).forEach((i) => (i.oninput = () => { setPath(N.S, i.dataset.in, i.value); N.save(); if (i.dataset.in === 'user.name') N.renderSidebar(); }));
    $$('[data-sel]', el).forEach((i) => (i.onchange = () => { setPath(N.S, i.dataset.sel, i.value); N.save(); }));
    $$('[data-range]', el).forEach((i) => (i.oninput = () => { s[i.dataset.range] = +i.value; N.save(); i.closest('.set-row').querySelector('.l span').textContent = i.value + ' tokens'; }));
    $$('[data-prov]', el).forEach((b) => (b.onclick = () => { s.provider = b.dataset.prov; N.save(); N.render(); }));
    $$('[data-model]', el).forEach((i) => (i.oninput = () => { s.models = s.models || {}; const m = (s.models[s.provider] = s.models[s.provider] || {}); m[i.dataset.model] = i.value.trim(); N.save(); }));
    $$('[data-ucol]', el).forEach((b) => (b.onclick = () => { N.S.user.color = b.dataset.ucol; N.save(); N.render(); }));
    $$('[data-theme-set]', el).forEach((b) => (b.onclick = () => { s.theme = b.dataset.themeSet; N.save(); N.applyTheme(); N.render(); }));
    $$('[data-accent]', el).forEach((b) => (b.onclick = () => { s.accent = b.dataset.accent; N.save(); N.applyTheme(); N.render(); }));
    $$('[data-density]', el).forEach((b) => (b.onclick = () => { s.density = b.dataset.density; N.save(); N.applyTheme(); N.render(); }));
    const fs = $('#fs', el); if (fs) fs.oninput = () => { s.fontSize = +fs.value; N.save(); N.applyTheme(); fs.closest('.set-row').querySelector('.l span').textContent = fs.value + 'px'; };
    $$('[data-addstyle]', el).forEach((b) => (b.onclick = () => { s.style = (s.style ? s.style.replace(/\s*$/, '') + ' ' : '') + b.dataset.addstyle + '.'; N.save(); N.render(); }));
    $$('[data-go]', el).forEach((b) => (b.onclick = () => N.go(b.dataset.go)));
    // memory
    const ma = $('#memadd', el); if (ma) { const add = () => { const v = $('#memnew', el).value.trim(); if (!v) return; N.S.memories.unshift({ id: uid('mem'), text: v, createdAt: Date.now() }); N.save(); N.render(); toast('Memory added'); }; ma.onclick = add; $('#memnew', el).onkeydown = (e) => e.key === 'Enter' && add(); }
    $$('[data-memdel]', el).forEach((b) => (b.onclick = () => { N.S.memories = N.S.memories.filter((m) => m.id !== b.dataset.memdel); N.save(); N.render(); toast('Memory deleted'); }));
    $$('[data-memedit]', el).forEach((b) => (b.onclick = async () => { const m = N.S.memories.find((x) => x.id === b.dataset.memedit); const v = await N.promptBox({ title: 'Edit memory', label: 'Memory', value: m.text }); if (v) { m.text = v; N.save(); N.render(); } }));
    const mc = $('#memclear', el); if (mc) mc.onclick = async () => { if (await N.confirmBox({ title: 'Clear all memories?', text: 'Nuvra will forget everything it saved about you.', ok: 'Clear all', danger: true })) { N.S.memories = []; N.save(); N.render(); } };
    // api keys
    $$('[data-key]', el).forEach((i) => { i.oninput = () => { s.apiKeys[i.dataset.key] = i.value.trim(); N.save(); }; i.onchange = () => N.render(); });
    $$('[data-test]', el).forEach((b) => (b.onclick = async () => {
      const pid = b.dataset.test; const k = s.apiKeys[pid]; if (!k) { toast('Paste a key first'); return; }
      b.disabled = true; b.textContent = 'Testing…';
      try {
        const list = await N.LIVE[pid].list(k);
        N.ui.modelList = N.ui.modelList || {}; N.ui.modelList[pid] = list;
        toast(`${N.PROVIDER_INFO[pid].name} key works. ${list.length} models found.`);
        N.render();
      } catch (e) { toast(e.message, { long: true }); b.disabled = false; b.textContent = 'Test'; }
    }));
    // data
    const exp = $('#exp', el); if (exp) exp.onclick = () => N.download('nuvra-export-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ app: 'nuvra', exportedAt: new Date().toISOString(), user: N.S.user, settings: { ...N.S.settings, apiKeys: undefined }, chats: N.S.chats, projects: N.S.projects, bots: N.S.bots.filter((b) => b.mine), memories: N.S.memories, schedules: N.S.schedules }, null, 2), 'application/json');
    const imp = $('#imp', el); if (imp) imp.onclick = () => { const fi = $('#file-input'); fi.value = ''; fi.accept = '.json,application/json'; fi.onchange = () => { const f = fi.files[0]; fi.accept = ''; if (!f) return; f.text().then((t) => { try { const d = JSON.parse(t); if (!Array.isArray(d.chats)) throw 0; const ids = new Set(N.S.chats.map((c) => c.id)); d.chats.forEach((c) => !ids.has(c.id) && N.S.chats.push(c)); N.save(); N.render(); toast(d.chats.length + ' chats imported'); } catch (e) { toast('That file is not a Nuvra export'); } }); }; fi.click(); };
    $$('[data-unarch]', el).forEach((b) => (b.onclick = () => { N.chatById(b.dataset.unarch).archived = false; N.save(); N.render(); toast('Chat restored'); }));
    $$('[data-delarch]', el).forEach((b) => (b.onclick = () => { N.S.chats = N.S.chats.filter((c) => c.id !== b.dataset.delarch); N.save(); N.render(); }));
    const aa = $('#archall', el); if (aa) aa.onclick = async () => { if (await N.confirmBox({ title: 'Archive all chats?', text: 'They move to Archived chats. You can restore them.', ok: 'Archive all' })) { N.S.chats.forEach((c) => (c.archived = true)); N.ui.chatId = null; N.save(); N.render(); } };
    const da = $('#delall', el); if (da) da.onclick = async () => { if (await N.confirmBox({ title: 'Delete all chats?', text: 'Every chat will be deleted for good.', ok: 'Delete all', danger: true })) { N.S.chats = []; N.ui.chatId = null; N.save(); N.render(); toast('All chats deleted'); } };
    // security / account
    const pw = $('#pw', el); if (pw) pw.onclick = () => modal({ title: 'Change password', body: '<p class="muted" style="margin-top:0">Password sign-in arrives with the real login. For now any sign-in button works.</p>', actions: [{ label: 'OK', kind: 'primary' }] });
    $$('[data-revoke]', el).forEach((b) => (b.onclick = () => { b.closest('.row').remove(); toast('Session signed out'); }));
    const oa = $('#outall', el); if (oa) oa.onclick = () => { $$('[data-revoke]', el).forEach((b) => b.closest('.row').remove()); toast('Signed out of other sessions'); };
    const rs = $('#reset', el); if (rs) rs.onclick = async () => { if (await N.confirmBox({ title: 'Reset Nuvra?', text: 'All chats, settings and API keys on this device will be deleted.', ok: 'Reset', danger: true })) { N.resetAll(); N.S.loggedIn = false; N.save(); N.ui = { view: 'chat', pending: [] }; N.applyTheme(); N.render(); } };
    const lo = $('#logout', el); if (lo) lo.onclick = N.logout;
    const dl = $('#delacc', el); if (dl) dl.onclick = async () => { if (await N.confirmBox({ title: 'Delete account?', text: 'This deletes all Nuvra data on this device.', ok: 'Delete account', danger: true })) { N.resetAll(); N.S.loggedIn = false; N.save(); N.ui = { view: 'chat', pending: [] }; N.render(); } };
  }

  /* ================= PLANS ================= */
  N.views.plans = function (el, top) {
    plain(top, 'Plans');
    const yearly = N.S.cycle === 'yearly';
    el.innerHTML = `<div class="page"><div class="page-h" style="justify-content:center;text-align:center"><div><h1>Plans that grow with you</h1><p>Start free. Upgrade when you need more power.</p></div></div>
      <div class="cycle"><div class="seg"><button aria-pressed="${!yearly}" data-cy="monthly">Monthly</button><button aria-pressed="${yearly}" data-cy="yearly">Yearly <span class="badge good">Save 20%</span></button></div></div>
      <div class="plans">${N.PLANS.map((p) => { const cur = N.S.plan === p.id; const price = yearly ? p.yearly : p.price; return `<div class="plan ${p.hot ? 'hot' : ''}">
        <h3>${esc(p.name)} ${p.hot ? '<span class="badge accent">Popular</span>' : ''}${cur ? '<span class="badge good">Current</span>' : ''}</h3>
        <p class="desc">${esc(p.desc)}</p>
        <div class="price">${price === null ? 'Custom' : money(price)}</div>
        <div class="per">${price === null ? 'Talk to us' : price === 0 ? 'Free forever' : `per ${p.perSeat ? 'seat / ' : ''}month${yearly ? ', billed yearly' : ''}`}</div>
        ${cur ? '<button class="btn block" disabled>Your plan</button>' : `<button class="btn ${p.hot ? 'primary' : ''} block" data-up="${p.id}">${N.PLANS.findIndex((x) => x.id === p.id) < N.PLANS.findIndex((x) => x.id === N.S.plan) ? 'Switch to ' : 'Upgrade to '}${esc(p.name)}</button>`}
        <ul>${p.features.map((f) => `<li>${icon('check', 16)}<span>${esc(f)}</span></li>`).join('')}</ul></div>`; }).join('')}</div>
      <h2 class="section-t" style="margin-top:36px">Compare plans</h2>
      <div class="card" style="padding:0"><div class="tbl-wrap"><table class="tbl cmp"><thead><tr><th>Feature</th>${N.PLANS.map((p) => `<th>${p.name}</th>`).join('')}</tr></thead><tbody>
        ${[['Messages per day', '50', '1,500', '10,000', '5,000 / seat'], ['Models', 'Swift, Pro', 'All', 'All', 'All'], ['Context window', '128K', '400K', '1M', '400K'], ['Projects', '3', 'Unlimited', 'Unlimited', 'Unlimited'], ['Custom bots', '1', 'Unlimited', 'Unlimited', 'Shared'], ['Deep research', '—', '✓', '✓', '✓'], ['Image creation', '—', '✓', '✓', '✓'], ['Agent mode, music, video', '—', '✓', '✓', '✓'], ['Scheduled tasks', '3', '25', '100', '100'], ['Connectors', '2', 'All', 'All + custom', 'All + custom'], ['Admin console', '—', '—', '—', '✓']].map((r) => `<tr>${r.map((c, i) => (i ? `<td>${c}</td>` : `<td><b style="font-weight:500">${c}</b></td>`)).join('')}</tr>`).join('')}
      </tbody></table></div></div>
      <h2 class="section-t" style="margin-top:36px">Questions</h2>
      <div class="list">${[['Can I cancel any time?', 'Yes. You keep your plan until the end of the billing period, then move to Free.'], ['Is there a free trial?', 'Free is free forever. Pro can be tried for 7 days on yearly billing.'], ['Will I be charged in this demo?', 'No. Upgrades here only change the demo data on this device.']].map(([q, a]) => `<details class="row" style="display:block"><summary style="cursor:pointer;font-weight:600">${q}</summary><p class="muted" style="margin:8px 0 0">${a}</p></details>`).join('')}</div></div>`;
    $$('[data-cy]', el).forEach((b) => (b.onclick = () => { N.S.cycle = b.dataset.cy; N.save(); N.render(); }));
    $$('[data-up]', el).forEach((b) => (b.onclick = () => checkout(N.planById(b.dataset.up))));
    $$('[data-sales]', el).forEach((b) => (b.onclick = () => modal({ title: 'Contact sales', body: `<label class="field"><span>Work email</span><input class="input" type="email" placeholder="you@company.com" autofocus></label><label class="field"><span>Team size</span><select class="select"><option>50–200</option><option>200–1,000</option><option>1,000+</option></select></label><label class="field"><span>What do you need?</span><textarea class="textarea"></textarea></label>`, actions: [{ label: 'Cancel' }, { label: 'Send request', kind: 'primary', onClick: () => toast('Request saved (demo). Nothing was sent.') }] })));
  };
  function checkout(p) {
    const yearly = N.S.cycle === 'yearly';
    if (p.id === 'free') {
      N.confirmBox({ title: 'Switch to Free?', text: 'You will lose Pro features at the end of this billing period.', ok: 'Switch to Free', danger: true }).then((ok) => { if (ok) { N.S.plan = 'free'; if (!N.canUse(N.modelById(N.S.settings.model))) N.S.settings.model = 'nuvra-pro'; N.save(); N.render(); toast('You are now on Free'); } });
      return;
    }
    const per = yearly ? p.yearly : p.price; const total = yearly ? per * 12 : per;
    modal({
      title: 'Upgrade to ' + p.name,
      body: `<div class="card" style="background:var(--sunk);border:0"><div style="display:flex;justify-content:space-between;gap:12px"><b>${esc(p.name)} plan</b><span>${money(per)}/mo</span></div><div class="small muted" style="margin-top:4px">${yearly ? 'Billed yearly' : 'Billed monthly'}${p.perSeat ? ' · 1 seat' : ''}</div>
        <div style="display:flex;justify-content:space-between;margin-top:12px;padding-top:12px;border-top:1px solid var(--line)"><b>Due today</b><b>${money(total)}</b></div></div>
        <div class="set-row"><div class="l"><b>Payment method</b><span>${esc(N.S.billing.card.brand)} ending ${esc(N.S.billing.card.last4)} (sample)</span></div><div class="c"><button class="btn sm" data-go-bill>Change</button></div></div>
        <p class="badge warn" style="height:auto;padding:8px 10px;margin:4px 0 0">Demo checkout: no payment is taken. Real payments come with the billing backend.</p>`,
      actions: [{ label: 'Cancel' }, { label: 'Confirm upgrade', kind: 'primary', onClick: async (api, m) => {
        const b = m.querySelector('.modal-f .primary'); b.disabled = true; b.textContent = 'Processing…'; await N.sleep(900);
        N.S.plan = p.id; N.S.renewsAt = Date.now() + (yearly ? 365 : 30) * N.DAY;
        N.S.invoices.unshift({ id: 'INV-2026-' + String(12 + N.S.invoices.length).padStart(4, '0'), date: Date.now(), amount: total, plan: p.name, status: 'Paid' });
        N.save(); N.render(); toast('Welcome to ' + p.name + '!');
      } }],
      onMount: (m, api) => { m.querySelector('[data-go-bill]').onclick = () => { api.close(); N.go('billing'); }; }
    });
  }

  /* ================= BILLING ================= */
  N.views.billing = function (el, top) {
    plain(top, 'Billing');
    const p = N.planById(N.S.plan); const yearly = N.S.cycle === 'yearly';
    const today = N.S.usage.daily.reduce((a, b) => a + b, 0);
    const lim = p.limit * 30; const pct = Math.min(100, (today / lim) * 100);
    const max = Math.max(...N.S.usage.daily);
    const days = N.S.usage.daily.map((v, i) => { const d = new Date(Date.now() - (13 - i) * N.DAY); return { v, l: d.getDate() }; });
    el.innerHTML = `<div class="page">${`<div class="page-h"><div><h1>Billing</h1><p>Manage your plan, usage and invoices.</p></div></div>`}
      <div class="kpis">
        <div class="kpi"><div class="k1">Current plan</div><div class="k2">${esc(p.name)}</div><div class="k3 muted">${p.price ? money(yearly ? p.yearly : p.price) + '/mo · renews ' + N.fmtDate(N.S.renewsAt) : 'Free forever'}</div></div>
        <div class="kpi"><div class="k1">Messages, last 14 days</div><div class="k2">${today.toLocaleString()}</div><div class="k3 muted">of ${lim.toLocaleString()} a month</div></div>
        <div class="kpi"><div class="k1">Tokens this month</div><div class="k2">${(N.S.usage.tokens / 1000).toFixed(0)}K</div><div class="k3 up">${icon('activity', 13).replace('class="i"', 'class="i" style="display:inline;vertical-align:-2px"')} +12% vs last month</div></div>
        <div class="kpi"><div class="k1">Storage</div><div class="k2">${N.S.usage.storage} GB</div><div class="k3 muted">of ${p.id === 'free' ? '1' : '100'} GB</div></div>
      </div>
      <div class="split">
        <section style="display:grid;gap:14px">
          <div class="card"><div class="card-top"><h3 class="grow">Usage this month</h3><span class="small muted">${pct.toFixed(0)}% of limit</span></div>
            <div class="meter ${pct > 80 ? 'warn' : ''}" style="margin:12px 0 4px"><i style="width:${pct.toFixed(1)}%"></i></div>
            <div class="bars" role="img" aria-label="Messages per day for the last 14 days">${days.map((d) => `<div class="b" title="${d.v} messages"><span>${d.v}</span><i style="height:${((d.v / max) * 100).toFixed(0)}%"></i><span>${d.l}</span></div>`).join('')}</div></div>
          <div class="card" style="padding:0"><div style="padding:16px 18px 8px"><h3>Invoices</h3></div><div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Date</th><th>Invoice</th><th>Plan</th><th class="num">Amount</th><th>Status</th><th></th></tr></thead><tbody>
            ${N.S.invoices.map((iv) => `<tr><td data-l="Date" class="nowrap">${N.fmtDate(iv.date)}</td><td data-l="Invoice">${esc(iv.id)}</td><td data-l="Plan">${esc(iv.plan)}</td><td data-l="Amount" class="num">${money(iv.amount)}</td><td data-l="Status"><span class="badge good">${esc(iv.status)}</span></td><td data-l=""><button class="btn ghost sm" data-iv="${esc(iv.id)}">View</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No invoices yet.</td></tr>'}
          </tbody></table></div></div>
        </section>
        <aside style="display:grid;gap:14px">
          <div class="card"><h3>Plan</h3><p>${esc(p.desc)}</p><div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap"><button class="btn primary" data-plans>Change plan</button>${p.id !== 'free' ? '<button class="btn danger" id="cancel">Cancel plan</button>' : ''}</div></div>
          <div class="card"><h3>Payment method</h3><div style="display:flex;gap:12px;align-items:center;margin-top:12px"><span class="tile" style="background:#1a1f71;width:48px;height:32px;border-radius:6px;font-size:.7rem">${esc(N.S.billing.card.brand.toUpperCase())}</span><div class="grow"><div style="font-weight:600">•••• ${esc(N.S.billing.card.last4)}</div><div class="small muted">Expires ${esc(N.S.billing.card.exp)} · sample card</div></div></div><button class="btn sm" style="margin-top:12px" id="pm">Update</button></div>
          <div class="card"><h3>Billing details</h3>
            <label class="field" style="margin-top:12px"><span>Name</span><input class="input" data-b="name" value="${esc(N.S.billing.name)}"></label>
            <label class="field"><span>Billing email</span><input class="input" type="email" data-b="email" value="${esc(N.S.billing.email)}"></label>
            <label class="field"><span>Country</span><input class="input" data-b="country" value="${esc(N.S.billing.country)}"></label>
            <label class="field" style="margin:0"><span>Tax ID (optional)</span><input class="input" data-b="taxId" value="${esc(N.S.billing.taxId)}"></label></div>
          <div class="card"><h3>Promo code</h3><div style="display:flex;gap:8px;margin-top:12px"><input class="input" id="promo" placeholder="Enter code"><button class="btn" id="apply">Apply</button></div><p class="hint" style="margin:8px 0 0">Try WELCOME20 in the demo.</p></div>
        </aside></div></div>`;
    $$('[data-plans]', el).forEach((b) => (b.onclick = () => N.go('plans')));
    $$('[data-b]', el).forEach((i) => (i.oninput = () => { N.S.billing[i.dataset.b] = i.value; N.save(); }));
    $('#apply', el).onclick = () => { const v = $('#promo', el).value.trim().toUpperCase(); toast(v === 'WELCOME20' ? '20% off your next invoice (demo)' : v ? 'That code is not valid' : 'Enter a code first'); };
    $('#pm', el).onclick = () => modal({ title: 'Update payment method', body: '<p class="muted" style="margin-top:0">Cards will be added through a secure payment provider once billing goes live. Nothing is stored in this demo.</p>', actions: [{ label: 'OK', kind: 'primary' }] });
    const c = $('#cancel', el); if (c) c.onclick = async () => { if (await N.confirmBox({ title: 'Cancel your plan?', text: `You keep ${p.name} until ${N.fmtDate(N.S.renewsAt)}, then move to Free.`, ok: 'Cancel plan', danger: true })) { N.S.plan = 'free'; if (!N.canUse(N.modelById(N.S.settings.model))) N.S.settings.model = 'nuvra-pro'; N.save(); N.render(); toast('Plan cancelled'); } };
    $$('[data-iv]', el).forEach((b) => (b.onclick = () => { const iv = N.S.invoices.find((x) => x.id === b.dataset.iv); modal({ title: 'Invoice ' + iv.id, body: `<div class="logo" style="margin-bottom:14px">${logoMark(24)}Nuvra</div><div class="set-row"><div class="l"><b>Billed to</b><span>${esc(N.S.billing.name)} · ${esc(N.S.billing.email)}</span></div></div><div class="set-row"><div class="l"><b>${esc(iv.plan)} plan</b><span>${N.fmtDate(iv.date)}</span></div><div class="c"><b>${money(iv.amount)}</b></div></div><div class="set-row"><div class="l"><b>Total paid</b></div><div class="c"><b>${money(iv.amount)}</b></div></div><p class="hint">Sample invoice.</p>`, actions: [{ label: 'Close', kind: 'primary' }] }); }));
  };

  /* ================= ADMIN ================= */
  const ADMIN_USERS = [
    ['Sara Ahmed', 'sara@example.com', 'team', 'Admin', 'Active', 1840], ['Leo Park', 'leo@example.com', 'pro', 'Member', 'Active', 920], ['Maya Cruz', 'maya@example.com', 'team', 'Member', 'Active', 1312],
    ['Omar Haddad', 'omar@example.com', 'free', 'Member', 'Suspended', 48], ['Ivy Chen', 'ivy@example.com', 'max', 'Owner', 'Active', 2650], ['Noah Kim', 'noah@example.com', 'pro', 'Member', 'Invited', 0],
    ['Riya Das', 'riya@example.com', 'free', 'Member', 'Active', 214], ['Ben Ortiz', 'ben@example.com', 'team', 'Billing', 'Active', 402]
  ];
  N.views.admin = function (el, top) {
    plain(top, 'Admin console');
    if (!N.S.adminUsers) { N.S.adminUsers = ADMIN_USERS.map(([name, email, plan, role, status, msgs]) => ({ id: uid('u'), name, email, plan, role, status, msgs })); N.S.flags = { voice: true, research: true, imageGen: true, betaModels: false, signups: true }; }
    const q = (N.ui.admQ || '').toLowerCase(); const pf = N.ui.admPlan || 'all';
    const users = N.S.adminUsers.filter((u) => (pf === 'all' || u.plan === pf) && (u.name + u.email).toLowerCase().includes(q));
    const mix = [['Nuvra Pro', 46], ['Nuvra Swift', 31], ['Nuvra Ultra', 15], ['Nuvra Vision', 8]];
    el.innerHTML = `<div class="page"><div class="page-h"><div><h1>Admin console</h1><p>Workspace health, people and controls. Sample data.</p></div><div style="display:flex;gap:8px"><button class="btn" id="inv">${icon('users', 16)}Invite people</button></div></div>
      <div class="kpis">
        <div class="kpi"><div class="k1">Total users</div><div class="k2">12,480</div><div class="k3 up">+8.2% this month</div></div>
        <div class="kpi"><div class="k1">Active today</div><div class="k2">3,214</div><div class="k3 up">+3.1% vs yesterday</div></div>
        <div class="kpi"><div class="k1">Messages, 24 h</div><div class="k2">182K</div><div class="k3 up">+11% vs last week</div></div>
        <div class="kpi"><div class="k1">Monthly revenue</div><div class="k2">$48,920</div><div class="k3 down">−1.4% churn impact</div></div>
      </div>
      <div class="split">
        <div class="card"><div class="card-top"><h3 class="grow">Daily messages climbed 38% in 30 days</h3><span class="small muted">Thousands</span></div><div class="fig" id="admchart" role="img" aria-label="Daily messages over the last 30 days"></div></div>
        <div class="card"><h3>Model usage</h3><div style="display:grid;gap:12px;margin-top:14px">${mix.map(([n, v], i) => `<div><div style="display:flex;justify-content:space-between;font-size:.88rem;margin-bottom:5px"><span>${n}</span><b class="nowrap">${v}%</b></div><div class="meter"><i style="width:${v}%;opacity:${1 - i * 0.2}"></i></div></div>`).join('')}</div>
          <h3 style="margin-top:22px">System status</h3><div style="display:grid;gap:8px;margin-top:10px">${[['Chat API', 'Operational', 'good'], ['Database', 'Operational', 'good'], ['File storage', 'Operational', 'good'], ['Scheduler queue', 'Degraded', 'warn']].map(([a, b, c]) => `<div style="display:flex;justify-content:space-between;align-items:center;font-size:.9rem"><span>${a}</span><span class="badge ${c}">${b}</span></div>`).join('')}</div></div>
      </div>
      <h2 class="section-t" style="margin-top:28px">People</h2>
      <div class="toolbar"><div class="search">${icon('search', 17)}<input class="input" id="aq" placeholder="Search people" value="${esc(N.ui.admQ || '')}" aria-label="Search people"></div>
        <select class="select" id="apf" style="width:auto" aria-label="Filter by plan">${['all', 'free', 'pro', 'max', 'team'].map((x) => `<option value="${x}" ${pf === x ? 'selected' : ''}>${x === 'all' ? 'All plans' : x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></div>
      <div class="card" style="padding:0"><div class="tbl-wrap"><table class="tbl stack"><thead><tr><th>Name</th><th>Plan</th><th>Role</th><th>Status</th><th class="num">Messages</th><th></th></tr></thead><tbody>
        ${users.map((u) => `<tr><td data-l="Name"><div style="display:flex;gap:10px;align-items:center"><span class="avatar" style="background:${N.colorFor(u.name)};width:28px;height:28px;font-size:.7rem">${esc(N.initials(u.name))}</span><span style="min-width:0"><b style="font-weight:600;display:block">${esc(u.name)}</b><span class="small muted">${esc(u.email)}</span></span></div></td>
          <td data-l="Plan">${esc(u.plan[0].toUpperCase() + u.plan.slice(1))}</td>
          <td data-l="Role"><select class="select" data-role="${u.id}" style="width:auto;padding:5px 8px;font-size:14px" aria-label="Role for ${esc(u.name)}">${['Owner', 'Admin', 'Billing', 'Member'].map((r) => `<option ${u.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select></td>
          <td data-l="Status"><span class="badge ${u.status === 'Active' ? 'good' : u.status === 'Suspended' ? 'bad' : 'warn'}">${esc(u.status)}</span></td>
          <td data-l="Messages" class="num">${u.msgs.toLocaleString()}</td>
          <td data-l=""><button class="btn ghost sm" data-ust="${u.id}">${u.status === 'Suspended' ? 'Restore' : 'Suspend'}</button></td></tr>`).join('') || '<tr><td colspan="6" class="muted">No people match.</td></tr>'}
      </tbody></table></div></div>
      <div class="split" style="margin-top:18px">
        <div class="card"><h3>Feature flags</h3>${[['voice', 'Voice input', 'Microphone button in the composer'], ['research', 'Deep research', 'Multi-step research tool'], ['imageGen', 'Image creation', 'Generate images in chat'], ['betaModels', 'Beta models', 'Show preview models to everyone'], ['signups', 'Open sign-ups', 'Anyone can create an account']].map(([k, n, d]) => row(n, d, `<button class="switch" role="switch" aria-checked="${!!N.S.flags[k]}" data-flag="${k}" aria-label="${n}"></button>`)).join('')}</div>
        <div class="card"><h3>Audit log</h3><div style="display:grid;gap:12px;margin-top:12px">${[['Sara Ahmed', 'changed the default model to Nuvra Pro', 2], ['Ivy Chen', 'invited 4 people to the workspace', 6], ['System', 'rotated the API signing key', 20], ['Ben Ortiz', 'downloaded invoice INV-2026-0011', 30], ['Sara Ahmed', 'turned on Deep research', 52]].map(([w, a, hh]) => `<div style="display:flex;gap:10px;font-size:.88rem"><span class="avatar" style="width:26px;height:26px;font-size:.66rem;background:${N.colorFor(w)}">${esc(N.initials(w))}</span><div><b style="font-weight:600">${w}</b> ${a}<div class="small muted">${hh} h ago</div></div></div>`).join('')}</div></div>
      </div></div>`;
    const aq = $('#aq', el); aq.oninput = () => { N.ui.admQ = aq.value; const pos = aq.selectionStart; N.render(); const x = $('#aq'); x.focus(); x.setSelectionRange(pos, pos); };
    $('#apf', el).onchange = (e) => { N.ui.admPlan = e.target.value; N.render(); };
    $$('[data-role]', el).forEach((s) => (s.onchange = () => { N.S.adminUsers.find((u) => u.id === s.dataset.role).role = s.value; N.save(); toast('Role updated'); }));
    $$('[data-ust]', el).forEach((b) => (b.onclick = () => { const u = N.S.adminUsers.find((x) => x.id === b.dataset.ust); u.status = u.status === 'Suspended' ? 'Active' : 'Suspended'; N.save(); N.render(); toast(u.name + (u.status === 'Suspended' ? ' suspended' : ' restored')); }));
    $$('[data-flag]', el).forEach((b) => (b.onclick = () => { const k = b.dataset.flag; N.S.flags[k] = !N.S.flags[k]; b.setAttribute('aria-checked', N.S.flags[k]); N.save(); }));
    $('#inv', el).onclick = () => modal({ title: 'Invite people', body: '<label class="field"><span>Emails</span><textarea class="textarea" placeholder="name@company.com, another@company.com" autofocus></textarea></label><label class="field"><span>Role</span><select class="select"><option>Member</option><option>Admin</option><option>Billing</option></select></label>', actions: [{ label: 'Cancel' }, { label: 'Send invites', kind: 'primary', onClick: () => toast('Invites saved (demo). No email was sent.') }] });
    drawAdminChart($('#admchart', el));
  };
  function drawAdminChart(box) {
    let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const data = Array.from({ length: 30 }, (_, i) => 120 + i * 1.6 + Math.sin(i / 2.2) * 9 + rnd() * 8);
    const draw = () => {
      if (!box.isConnected) { ro.disconnect(); return; }
      const W = box.clientWidth, H = box.clientHeight; if (!W) return;
      const m = { l: 34, r: 44, t: 14, b: 26 }; const lo = 100, hi = 180;
      const x = (i) => m.l + (i / (data.length - 1)) * (W - m.l - m.r); const y = (v) => m.t + (1 - (v - lo) / (hi - lo)) * (H - m.t - m.b);
      const pts = data.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
      const ticks = [100, 140, 180];
      const step = W < 520 ? 10 : 5;
      box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
        ${ticks.map((t) => `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line)"/><text x="${m.l - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
        <path d="M${pts[0]} L${pts.join(' L')} L${x(data.length - 1)},${H - m.b} L${m.l},${H - m.b}Z" fill="var(--accent)" opacity=".12"/>
        <polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="${x(data.length - 1)}" cy="${y(data[data.length - 1])}" r="4.5" fill="var(--accent)"/>
        <text x="${x(data.length - 1) + 8}" y="${y(data[data.length - 1]) + 4}" style="fill:var(--ink);font-weight:600">${data[data.length - 1].toFixed(0)}K</text>
        ${data.map((_, i) => (i % step === 0 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${new Date(Date.now() - (29 - i) * N.DAY).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</text>` : '')).join('')}
      </svg>`;
    };
    const ro = new ResizeObserver(draw); ro.observe(box);
  }

  /* ================= LOGIN ================= */
  N.renderLogin = function (root) {
    const mode = N.ui.authMode || 'login';
    root.innerHTML = `<div class="login">
      <section class="login-art"><span class="orb"></span><span class="orb b"></span>
        <div class="la-top"><span class="logo light">${lightMark(32)}<span>Nuvra</span></span></div>
        <div class="la-mid">
          <span class="eyebrow">${icon('spark', 13)}Your AI workspace</span>
          <h2>Think, write and build with an AI that knows your work.</h2>
          <p>Chat, projects, custom bots, connectors and scheduled tasks, all in one calm place.</p>
          <ul class="la-feats"><li>${icon('compass', 15)}Deep research</li><li>${icon('image', 15)}Images</li><li>${icon('panel', 15)}Canvas</li><li>${icon('plug', 15)}Connectors</li><li>${icon('clock', 15)}Scheduled tasks</li></ul>
        </div>
        <div class="demo-chat" aria-hidden="true">
          <div class="u">Turn my notes into a launch plan</div>
          <div class="a"><b>Launch plan, 3 weeks</b><br>1. Week 1: finish onboarding and <code>beta</code> invites<br>2. Week 2: press kit and store listing<br>3. Week 3: launch day checklist</div>
          <div class="u">Remind me every Monday</div>
          <div class="a">Done. I'll send your plan every Monday at 9:00 AM.</div>
        </div>
      </section>
      <section class="login-form"><div class="login-card">
        <div class="lc-logo">${logoMark(48)}<span>Nuvra</span></div>
        <h1>Welcome to Nuvra</h1>
        <p class="sub">Set up your profile to start. It takes a few seconds.</p>
        <form id="lf">
          <label class="field"><span>Your name</span><input class="input" id="ln" placeholder="Your name" autocomplete="name" value="${N.S.user.name && N.S.user.name !== 'Alex Rivera' ? esc(N.S.user.name) : ''}" required></label>
          <label class="field"><span>Email (optional)</span><input class="input" type="email" id="le" placeholder="you@example.com" autocomplete="email"></label>
          <button class="btn primary block" style="height:44px" type="submit">Get started</button>
        </form>
        <p class="fine">Your chats, settings and API keys are saved only on this device.</p>
      </div></section></div>`;
    $('#lf', root).onsubmit = (e) => {
      e.preventDefault();
      const nm = $('#ln', root).value.trim(); const em = $('#le', root).value.trim();
      if (!nm) { toast('Type your name'); return; }
      const fresh = !N.S.started;
      if (fresh) { N.S.chats = []; N.S.memories = []; N.S.images = []; N.S.artifacts = []; N.S.invoices = []; N.S.projects = []; N.S.folders = []; N.S.schedules = []; N.S.connectors = {}; N.S.customConnectors = []; N.S.customSkills = N.S.customSkills || []; N.S.settings.about = ''; N.S.settings.style = ''; N.S.bots = N.S.bots.filter((b) => !b.mine); N.S.usage.daily = N.S.usage.daily.map(() => 0); N.S.started = Date.now(); N.S.user.joined = Date.now(); N.S.user.nick = nm.split(' ')[0]; }
      N.S.user.name = nm; if (em.includes('@')) N.S.user.email = em; else if (fresh) N.S.user.email = '';
      N.S.loggedIn = true; N.save(); N.ui.view = 'chat'; N.ui.chatId = null; N.render();
      toast('Welcome, ' + nm.split(' ')[0] + '! Add an API key in Settings for real AI.', { long: true });
    };
  };
  const lightMark = (z) => `<svg width="${z}" height="${z}" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="10" fill="#fff"/><path d="M10.5 22V10.5l11 11V10" stroke="var(--accent)" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23.5" cy="8.5" r="2.2" fill="var(--accent)"/></svg>`;
  const googleG = () => '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.3H12v4.3h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2-1.9 3.2-4.7 3.2-8z"/><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z"/><path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z"/><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z"/></svg>';
})(window.N);
