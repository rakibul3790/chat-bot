/* Nuvra — Projects, Bots, Library, Connectors, Scheduler. */
(function (N) {
  'use strict';
  const { esc, uid, icon, $, $$, toast, modal, menu, copyText } = N;
  const head = (title, sub, actions = '') => `<div class="page-h"><div><h1>${esc(title)}</h1>${sub ? `<p>${esc(sub)}</p>` : ''}</div><div style="display:flex;gap:8px;flex-wrap:wrap">${actions}</div></div>`;
  const plain = (top, title) => { top.innerHTML = `<span class="ttl">${esc(title)}</span>`; };

  /* ================= PROJECTS ================= */
  N.views.projects = function (el, top) {
    plain(top, 'Projects');
    const q = (N.ui.projQ || '').toLowerCase();
    const list = N.S.projects.filter((p) => (p.name + ' ' + p.description).toLowerCase().includes(q));
    el.innerHTML = `<div class="page">${head('Projects', 'Keep chats, files and instructions together for each piece of work.', `<button class="btn primary" id="np">${icon('plus')}New project</button>`)}
      <div class="toolbar"><div class="search">${icon('search', 17)}<input class="input" id="pq" placeholder="Search projects" value="${esc(N.ui.projQ || '')}" aria-label="Search projects"></div></div>
      ${list.length ? `<div class="grid">${list.map((p) => {
        const n = N.S.chats.filter((c) => c.projectId === p.id && !c.archived && !c.temp).length;
        return `<div class="card click" data-p="${p.id}" tabindex="0" role="button"><div class="card-top"><span class="tile" style="background:${p.color}">${esc(N.initials(p.name))}</span><div class="grow"><h3>${esc(p.name)}</h3></div><button class="ib sm" data-pm="${p.id}" aria-label="Project options">${icon('dots')}</button></div>
          <p>${esc(p.description || 'No description')}</p>
          <div class="card-foot"><span>${icon('chat', 14)}</span><span>${n} chat${n === 1 ? '' : 's'}</span><span>·</span><span>${p.files.length} file${p.files.length === 1 ? '' : 's'}</span><span class="grow"></span><span>${N.timeAgo(p.createdAt)}</span></div></div>`;
      }).join('')}</div>` : `<div class="card empty-state">${icon('project', 28)}<p>No projects match. Create one to group related chats.</p></div>`}
    </div>`;
    $('#np', el).onclick = () => projectModal();
    const pq = $('#pq', el); pq.oninput = () => { N.ui.projQ = pq.value; const pos = pq.selectionStart; N.render(); const n = $('#pq'); n.focus(); n.setSelectionRange(pos, pos); };
    $$('[data-p]', el).forEach((c) => {
      c.onclick = (e) => { if (e.target.closest('[data-pm]')) return; N.ui.projectId = c.dataset.p; N.go('project'); };
      c.onkeydown = (e) => { if (e.key === 'Enter') c.click(); };
    });
    $$('[data-pm]', el).forEach((b) => (b.onclick = (e) => { e.stopPropagation(); projMenu(b, N.projectById(b.dataset.pm)); }));
  };
  function projMenu(anchor, p) {
    menu(anchor, [
      { label: 'Edit details', icon: 'edit', onClick: () => projectModal(p) },
      { label: 'New chat in project', icon: 'chat', onClick: () => N.newChat({ projectId: p.id }) },
      '-',
      { label: 'Delete project', icon: 'trash', danger: true, onClick: async () => {
        if (!(await N.confirmBox({ title: 'Delete project?', text: `"${p.name}" will be deleted. Its chats stay in your history.`, ok: 'Delete', danger: true }))) return;
        N.S.projects = N.S.projects.filter((x) => x !== p); N.S.chats.forEach((c) => { if (c.projectId === p.id) c.projectId = null; }); N.save(); N.go('projects'); toast('Project deleted');
      } }
    ], { align: 'right' });
  }
  function projectModal(p) {
    const isNew = !p; const colors = ['#3355ff', '#0e9f6e', '#f0533a', '#8b5cf6', '#e0a106', '#0ea5c6', '#db2777'];
    let color = p ? p.color : colors[N.S.projects.length % colors.length];
    if (isNew && N.S.plan === 'free' && N.S.projects.length >= 3) { toast('Free plan allows 3 projects', { action: 'Upgrade', onAction: () => N.go('plans') }); return; }
    modal({
      title: isNew ? 'New project' : 'Edit project',
      body: `<label class="field"><span>Name</span><input class="input" id="pn" value="${esc(p ? p.name : '')}" placeholder="e.g. Website redesign" autofocus></label>
        <label class="field"><span>Description</span><input class="input" id="pd" value="${esc(p ? p.description : '')}" placeholder="What is this project about?"></label>
        <label class="field"><span>Instructions</span><textarea class="textarea" id="pi" placeholder="How should Nuvra respond in this project?">${esc(p ? p.instructions : '')}</textarea></label>
        <div class="field"><span>Colour</span><div class="swatches">${colors.map((c) => `<button type="button" class="sw" style="background:${c}" data-c="${c}" aria-pressed="${c === color}" aria-label="Colour ${c}"></button>`).join('')}</div></div>`,
      actions: [{ label: 'Cancel' }, { label: isNew ? 'Create project' : 'Save', kind: 'primary', onClick: (a, el) => {
        const name = $('#pn', el).value.trim(); if (!name) { toast('Give the project a name'); return false; }
        const data = { name, description: $('#pd', el).value.trim(), instructions: $('#pi', el).value.trim(), color };
        if (isNew) { const np = { id: uid('p'), files: [], createdAt: Date.now(), ...data }; N.S.projects.unshift(np); N.ui.projectId = np.id; N.save(); N.go('project'); toast('Project created'); }
        else { Object.assign(p, data); N.save(); N.render(); toast('Saved'); }
      } }],
      onMount: (el) => $$('[data-c]', el).forEach((b) => (b.onclick = () => { color = b.dataset.c; $$('[data-c]', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); }))
    });
  }
  N.projectModal = projectModal;

  N.views.project = function (el, top) {
    const p = N.projectById(N.ui.projectId);
    if (!p) { N.go('projects'); return; }
    plain(top, p.name);
    const chats = N.S.chats.filter((c) => c.projectId === p.id && !c.archived && !c.temp).sort((a, b) => b.updatedAt - a.updatedAt);
    const used = p.files.reduce((s, f) => s + f.size, 0); const cap = 50 * 1048576;
    el.innerHTML = `<div class="page"><button class="back" id="bk">${icon('back', 16)}All projects</button>
      ${head(p.name, p.description, `<button class="btn" id="pe">${icon('edit', 16)}Edit</button><button class="btn primary" id="pc">${icon('plus')}New chat</button>`)}
      <div class="split">
        <section>
          <h2 class="section-t">Chats</h2>
          ${chats.length ? `<div class="list">${chats.map((c) => `<button class="row" style="width:100%;border-left:0;border-right:0;border-top:0;background:transparent;text-align:left" data-c="${c.id}">${icon('chat')}<span class="grow"><span class="r1" style="display:block">${esc(c.title)}</span><span class="r2" style="display:block">${esc((c.messages[c.messages.length - 1] || {}).content || '').slice(0, 90)}</span></span><span class="small muted nowrap">${N.timeAgo(c.updatedAt)}</span></button>`).join('')}</div>`
            : `<div class="card empty-state">${icon('chat', 26)}<p>No chats yet. Start one and it will use this project's instructions and files.</p></div>`}
        </section>
        <aside style="display:grid;gap:14px">
          <div class="card"><div class="card-top"><h3 class="grow">Instructions</h3><span class="small muted" id="isv"></span></div>
            <textarea class="textarea" id="pins" style="margin-top:10px;min-height:130px" placeholder="Tell Nuvra how to respond in this project">${esc(p.instructions)}</textarea></div>
          <div class="card"><div class="card-top"><h3 class="grow">Files</h3><button class="btn sm" id="pu">${icon('upload', 15)}Add files</button></div>
            <div style="margin:12px 0 6px" class="meter"><i style="width:${Math.max(1, (used / cap) * 100).toFixed(1)}%"></i></div>
            <div class="small muted">${N.fmtBytes(used)} of 50 MB project knowledge</div>
            <div style="margin-top:10px;display:grid;gap:6px">${p.files.length ? p.files.map((f) => `<div class="att" style="max-width:none">${icon('file', 17)}<span style="flex:1;min-width:0"><span class="nm" style="display:block">${esc(f.name)}</span><span class="sz">${N.fmtBytes(f.size)}</span></span><button class="ib sm" data-rf="${f.id}" aria-label="Remove ${esc(f.name)}">${icon('trash', 15)}</button></div>`).join('') : '<p class="small muted" style="margin:6px 0 0">Add PDFs, docs or code. Nuvra will use them as context.</p>'}</div></div>
        </aside>
      </div></div>`;
    $('#bk', el).onclick = () => N.go('projects');
    $('#pe', el).onclick = () => projectModal(p);
    $('#pc', el).onclick = () => N.newChat({ projectId: p.id });
    $$('[data-c]', el).forEach((b) => (b.onclick = () => N.openChat(b.dataset.c)));
    let t; const ins = $('#pins', el);
    ins.oninput = () => { clearTimeout(t); $('#isv', el).textContent = 'Saving…'; t = setTimeout(() => { p.instructions = ins.value; N.save(); $('#isv', el).textContent = 'Saved'; }, 500); };
    $('#pu', el).onclick = () => { const fi = $('#file-input'); fi.value = ''; fi.onchange = () => { Array.from(fi.files).forEach((f) => p.files.push({ id: uid('pf'), name: f.name, size: f.size, type: f.type })); N.save(); N.render(); toast('Files added to project'); }; fi.click(); };
    $$('[data-rf]', el).forEach((b) => (b.onclick = () => { p.files = p.files.filter((f) => f.id !== b.dataset.rf); N.save(); N.render(); }));
  };

  /* ================= BOTS ================= */
  N.views.bots = function (el, top) {
    plain(top, 'Bots');
    const tab = N.ui.botTab || 'explore'; const q = (N.ui.botQ || '').toLowerCase();
    const list = N.S.bots.filter((b) => (tab === 'mine' ? b.mine : true) && (b.name + b.description).toLowerCase().includes(q));
    el.innerHTML = `<div class="page">${head('Bots', 'Custom assistants with their own instructions, starters and tools.', `<button class="btn primary" id="nb">${icon('plus')}Create bot</button>`)}
      <div class="tabs" role="tablist"><button role="tab" aria-selected="${tab === 'explore'}" data-t="explore">Explore</button><button role="tab" aria-selected="${tab === 'mine'}" data-t="mine">My bots</button></div>
      <div class="toolbar"><div class="search">${icon('search', 17)}<input class="input" id="bq" placeholder="Search bots" value="${esc(N.ui.botQ || '')}" aria-label="Search bots"></div></div>
      ${list.length ? `<div class="grid">${list.map((b) => `<div class="card"><div class="card-top"><span class="tile" style="background:${b.color}">${esc(N.initials(b.name))}</span><div class="grow"><h3>${esc(b.name)}</h3><div class="small muted">${b.mine ? 'By you' : 'By ' + esc(b.by || 'Nuvra')}</div></div>${b.mine ? `<button class="ib sm" data-bm="${b.id}" aria-label="Bot options">${icon('dots')}</button>` : ''}</div>
          <p>${esc(b.description)}</p>
          <div class="card-foot"><span>${icon('users', 14)}</span><span>${b.uses >= 1000 ? (b.uses / 1000).toFixed(1) + 'K' : b.uses} chats</span><span class="grow"></span><button class="btn sm" data-chat="${b.id}">${icon('chat', 15)}Chat</button></div></div>`).join('')}</div>`
        : `<div class="card empty-state">${icon('bot', 28)}<p>${tab === 'mine' ? "You haven't made a bot yet." : 'No bots match your search.'}</p><button class="btn primary" data-create>${icon('plus')}Create bot</button></div>`}
    </div>`;
    $('#nb', el).onclick = () => botModal();
    $$('[data-create]', el).forEach((b) => (b.onclick = () => botModal()));
    $$('[data-t]', el).forEach((b) => (b.onclick = () => { N.ui.botTab = b.dataset.t; N.render(); }));
    const bq = $('#bq', el); bq.oninput = () => { N.ui.botQ = bq.value; const pos = bq.selectionStart; N.render(); const n = $('#bq'); n.focus(); n.setSelectionRange(pos, pos); };
    $$('[data-chat]', el).forEach((b) => (b.onclick = () => { const bot = N.botById(b.dataset.chat); bot.uses++; N.newChat({ botId: bot.id }); }));
    $$('[data-bm]', el).forEach((b) => (b.onclick = () => {
      const bot = N.botById(b.dataset.bm);
      menu(b, [{ label: 'Edit', icon: 'edit', onClick: () => botModal(bot) }, { label: 'Duplicate', icon: 'copy', onClick: () => { N.S.bots.unshift({ ...bot, id: uid('b'), name: bot.name + ' copy', uses: 0 }); N.save(); N.render(); } }, '-', { label: 'Delete', icon: 'trash', danger: true, onClick: async () => { if (await N.confirmBox({ title: 'Delete bot?', text: bot.name + ' will be deleted.', ok: 'Delete', danger: true })) { N.S.bots = N.S.bots.filter((x) => x !== bot); N.save(); N.render(); } } }], { align: 'right' });
    }));
  };
  function botModal(bot) {
    const isNew = !bot; const colors = ['#0e9f6e', '#3355ff', '#f0533a', '#8b5cf6', '#e0a106', '#0ea5c6', '#db2777', '#475569'];
    const d = bot ? { ...bot, starters: [...(bot.starters || [])], tools: [...(bot.tools || [])] } : { name: '', description: '', instructions: '', starters: ['', '', ''], model: 'nuvra-pro', tools: [], color: colors[0] };
    while (d.starters.length < 3) d.starters.push('');
    const preview = (el) => { const pv = $('#bpv', el); pv.innerHTML = `<span class="tile" style="width:56px;height:56px;border-radius:16px;background:${d.color};font-size:1.3rem">${esc(N.initials(d.name || 'Bot'))}</span><h3 style="margin-top:10px">${esc(d.name || 'Your bot')}</h3><p class="small muted" style="margin:4px 0 12px">${esc(d.description || 'A short description shows here.')}</p>${d.starters.filter(Boolean).map((s) => `<div class="sug" style="padding:9px 12px;margin-top:6px;font-size:.84rem">${esc(s)}</div>`).join('')}`; };
    modal({
      title: isNew ? 'Create a bot' : 'Edit bot', wide: true,
      body: `<div class="split"><div>
        <label class="field"><span>Name</span><input class="input" id="bn" value="${esc(d.name)}" placeholder="e.g. Recipe Helper" autofocus></label>
        <label class="field"><span>Description</span><input class="input" id="bd" value="${esc(d.description)}" placeholder="What does this bot do?"></label>
        <label class="field"><span>Instructions</span><textarea class="textarea" id="bi" placeholder="How should it behave? What should it avoid?">${esc(d.instructions)}</textarea></label>
        <div class="field"><span>Conversation starters</span>${d.starters.map((s, i) => `<input class="input" data-st="${i}" value="${esc(s)}" placeholder="Starter ${i + 1}" style="margin-bottom:6px">`).join('')}</div>
        <label class="field"><span>Model</span><select class="select" id="bmd">${N.MODELS.map((m) => `<option value="${m.id}" ${m.id === d.model ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
        <div class="field"><span>Tools</span><div class="chips">${N.TOOLS.filter((t) => t.id !== 'canvas').map((t) => `<button type="button" class="chip" data-tool="${t.id}" aria-pressed="${d.tools.includes(t.id)}">${esc(t.name)}</button>`).join('')}</div></div>
        <div class="field"><span>Colour</span><div class="swatches">${colors.map((c) => `<button type="button" class="sw" style="background:${c}" data-c="${c}" aria-pressed="${c === d.color}" aria-label="Colour ${c}"></button>`).join('')}</div></div>
      </div><div><div class="small muted" style="margin-bottom:8px">Preview</div><div class="card" id="bpv" style="text-align:center;background:var(--sunk)"></div></div></div>`,
      actions: [{ label: 'Cancel' }, { label: isNew ? 'Create bot' : 'Save changes', kind: 'primary', onClick: () => {
        if (!d.name.trim()) { toast('Give the bot a name'); return false; }
        const clean = { ...d, name: d.name.trim(), starters: d.starters.map((s) => s.trim()).filter(Boolean) };
        if (isNew) { N.S.bots.unshift({ ...clean, id: uid('b'), mine: true, uses: 0, createdAt: Date.now() }); N.ui.botTab = 'mine'; toast('Bot created'); }
        else { Object.assign(bot, clean); toast('Bot saved'); }
        N.save(); N.render();
      } }],
      onMount: (el) => {
        preview(el);
        const bind = (sel, key) => ($(sel, el).oninput = (e) => { d[key] = e.target.value; preview(el); });
        bind('#bn', 'name'); bind('#bd', 'description'); bind('#bi', 'instructions');
        $('#bmd', el).onchange = (e) => (d.model = e.target.value);
        $$('[data-st]', el).forEach((i) => (i.oninput = () => { d.starters[+i.dataset.st] = i.value; preview(el); }));
        $$('[data-tool]', el).forEach((b) => (b.onclick = () => { const t = b.dataset.tool; d.tools = d.tools.includes(t) ? d.tools.filter((x) => x !== t) : [...d.tools, t]; b.setAttribute('aria-pressed', d.tools.includes(t)); }));
        $$('[data-c]', el).forEach((b) => (b.onclick = () => { d.color = b.dataset.c; $$('[data-c]', el).forEach((x) => x.setAttribute('aria-pressed', x === b)); preview(el); }));
      }
    });
  }

  /* ================= LIBRARY ================= */
  N.views.library = function (el, top) {
    plain(top, 'Library');
    const tab = N.ui.libTab || 'canvas';
    const files = [];
    N.S.chats.forEach((c) => c.messages.forEach((m) => (m.attachments || []).forEach((a) => files.push({ ...a, chat: c, at: m.createdAt }))));
    let body = '';
    if (tab === 'canvas') body = N.S.artifacts.length ? `<div class="grid">${N.S.artifacts.map((a) => `<button class="card click" style="text-align:left" data-a="${a.id}"><div class="card-top"><span class="tile" style="background:var(--soft);color:var(--accent)">${icon(a.kind === 'code' ? 'code' : 'file', 20)}</span><div class="grow"><h3>${esc(a.title)}</h3><div class="small muted">${a.kind === 'code' ? esc(a.lang) : 'Document'} · ${N.timeAgo(a.updatedAt || a.createdAt)}</div></div></div>
        <pre style="margin:12px 0 0;max-height:96px;overflow:hidden;font:12px/1.5 'JetBrains Mono',monospace;color:var(--ink3);white-space:pre-wrap">${esc(a.content.slice(0, 220))}</pre></button>`).join('')}</div>` : empty('library', 'Code and documents from your chats will show here.');
    else if (tab === 'images') body = N.S.images.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(180px,1fr))">${N.S.images.map((im) => `<div class="card" style="padding:8px"><div class="gen-img" style="width:100%;margin:0">${im.src ? `<img src="${esc(im.src)}" alt="">` : im.svg}</div><div class="small" style="padding:8px 4px 2px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${esc(im.prompt)}</div><div style="display:flex;gap:4px"><button class="btn ghost sm" data-ic="${im.chatId}">${icon('chat', 15)}Open chat</button><button class="ib sm" data-idel="${im.id}" aria-label="Delete image">${icon('trash', 15)}</button></div></div>`).join('')}</div>` : empty('image', 'Turn on Create image in the tools menu, then ask for a picture.');
    else body = files.length ? `<div class="list">${files.map((f) => `<div class="row">${f.thumb ? `<img src="${esc(f.thumb)}" alt="" style="width:36px;height:36px;border-radius:8px;object-fit:cover">` : icon('file')}<div class="grow"><div class="r1">${esc(f.name)}</div><div class="r2">${N.fmtBytes(f.size)} · in "${esc(f.chat.title)}"</div></div><button class="btn sm" data-fc="${f.chat.id}">Open chat</button></div>`).join('')}</div>` : empty('file', 'Files you attach in chats will be listed here.');
    el.innerHTML = `<div class="page">${head('Library', 'Everything you have made with Nuvra, in one place.')}
      <div class="tabs" role="tablist">${[['canvas', 'Canvas', N.S.artifacts.length], ['images', 'Images', N.S.images.length], ['files', 'Files', files.length]].map(([id, n, c]) => `<button role="tab" aria-selected="${tab === id}" data-t="${id}">${n} <span class="badge">${c}</span></button>`).join('')}</div>${body}</div>`;
    $$('[data-t]', el).forEach((b) => (b.onclick = () => { N.ui.libTab = b.dataset.t; N.render(); }));
    $$('[data-a]', el).forEach((b) => (b.onclick = () => { const a = N.artifactById(b.dataset.a); if (a.chatId && N.chatById(a.chatId)) { N.ui.chatId = a.chatId; N.go('chat', { keepChat: true }); } N.openCanvas(a.id); }));
    $$('[data-ic],[data-fc]', el).forEach((b) => (b.onclick = () => (N.chatById(b.dataset.ic || b.dataset.fc) ? N.openChat(b.dataset.ic || b.dataset.fc) : toast('That chat was deleted'))));
    $$('[data-idel]', el).forEach((b) => (b.onclick = () => { N.S.images = N.S.images.filter((x) => x.id !== b.dataset.idel); N.save(); N.render(); }));
  };
  const empty = (ic, t) => `<div class="card empty-state">${icon(ic, 28)}<p>${esc(t)}</p></div>`;

  /* ================= CONNECTORS ================= */
  N.views.connectors = function (el, top) {
    plain(top, 'Connectors');
    const cat = N.ui.conCat || 'All'; const q = (N.ui.conQ || '').toLowerCase();
    const cats = ['All', 'Connected', ...new Set(N.CONNECTOR_CATALOG.map((c) => c.cat))];
    const all = [...N.CONNECTOR_CATALOG, ...N.S.customConnectors.map((c) => ({ ...c, cat: 'Custom', custom: true }))];
    const list = all.filter((c) => (cat === 'All' || c.cat === cat || (cat === 'Connected' && N.S.connectors[c.id])) && (c.name + c.desc).toLowerCase().includes(q));
    const n = Object.values(N.S.connectors).filter(Boolean).length;
    el.innerHTML = `<div class="page">${head('Connectors', `Let Nuvra read and act in your apps. ${n} connected.`, `<button class="btn" id="cc">${icon('plus')}Custom connector</button>`)}
      <div class="toolbar"><div class="search">${icon('search', 17)}<input class="input" id="cq" placeholder="Search connectors" value="${esc(N.ui.conQ || '')}" aria-label="Search connectors"></div></div>
      <div class="chips" style="margin-bottom:16px">${cats.map((c) => `<button class="chip" data-cat="${c}" aria-pressed="${c === cat}">${c}</button>`).join('')}</div>
      <div class="grid">${list.map((c) => { const on = !!N.S.connectors[c.id]; return `<div class="card"><div class="card-top"><span class="tile" style="background:${c.color}">${esc(N.initials(c.name))}</span><div class="grow"><h3>${esc(c.name)}</h3><div class="small muted">${esc(c.cat)}</div></div>${on ? '<span class="badge good">Connected</span>' : ''}</div><p>${esc(c.desc)}</p>
        <div class="card-foot"><span class="grow"></span>${on ? `<button class="btn sm" data-manage="${c.id}">Manage</button>` : `<button class="btn primary sm" data-connect="${c.id}">Connect</button>`}</div></div>`; }).join('') || '<p class="muted">No connectors match.</p>'}</div>
      <p class="hint" style="margin-top:18px">Custom connectors (MCP servers) work right away when you use Claude. App connectors tell the AI which apps you use; full account access needs the Nuvra sign-in server, which is not on in this version.</p></div>`;
    const cq = $('#cq', el); cq.oninput = () => { N.ui.conQ = cq.value; const pos = cq.selectionStart; N.render(); const x = $('#cq'); x.focus(); x.setSelectionRange(pos, pos); };
    $$('[data-cat]', el).forEach((b) => (b.onclick = () => { N.ui.conCat = b.dataset.cat; N.render(); }));
    const find = (id) => all.find((c) => c.id === id);
    $$('[data-connect]', el).forEach((b) => (b.onclick = () => connectModal(find(b.dataset.connect))));
    $$('[data-manage]', el).forEach((b) => (b.onclick = () => manageModal(find(b.dataset.manage))));
    $('#cc', el).onclick = customModal;
  };
  function connectModal(c) {
    modal({
      title: 'Connect ' + c.name,
      body: `<div style="display:flex;gap:14px;align-items:center;margin-bottom:14px"><span class="tile" style="background:${c.color}">${esc(N.initials(c.name))}</span>${icon('link')}<span class="tile" style="background:var(--accent)">N</span></div>
        <p style="margin-top:0">Turning on ${esc(c.name)} tells the AI that you use it, so it can guide you and work with anything you paste or attach from it.</p>
        <p class="hint">Reading your ${esc(c.name)} account directly needs the Nuvra sign-in server, which is not on in this version. You can turn this off at any time.</p>`,
      actions: [{ label: 'Cancel' }, { label: 'Turn on', kind: 'primary', onClick: () => { N.S.connectors[c.id] = true; N.save(); N.render(); toast(c.name + ' turned on'); } }]
    });
  }
  function manageModal(c) {
    modal({
      title: c.name,
      body: `<div class="set-row"><div class="l"><b>Read content</b><span>Search and read items</span></div><div class="c"><button class="switch" role="switch" aria-checked="true" aria-label="Read content"></button></div></div>
        <div class="set-row"><div class="l"><b>Create and edit</b><span>Let Nuvra make changes when you ask</span></div><div class="c"><button class="switch" role="switch" aria-checked="false" aria-label="Create and edit"></button></div></div>
        <div class="set-row"><div class="l"><b>Use in scheduled tasks</b><span>Allow tasks to read this app while you're away</span></div><div class="c"><button class="switch" role="switch" aria-checked="true" aria-label="Use in scheduled tasks"></button></div></div>
        <p class="hint">Connected account: ${esc(N.S.user.email)}</p>`,
      actions: [{ label: 'Disconnect', kind: 'danger', onClick: () => { delete N.S.connectors[c.id]; if (c.custom) N.S.customConnectors = N.S.customConnectors.filter((x) => x.id !== c.id); N.save(); N.render(); toast(c.name + ' disconnected'); } }, { label: 'Done', kind: 'primary' }],
      onMount: (el) => $$('.switch', el).forEach((s) => (s.onclick = () => s.setAttribute('aria-checked', s.getAttribute('aria-checked') !== 'true')))
    });
  }
  function customModal() {
    modal({
      title: 'Add custom connector',
      body: `<p class="muted" style="margin-top:0">Connect any service that speaks the Model Context Protocol (MCP).</p>
        <label class="field"><span>Name</span><input class="input" id="xn" placeholder="e.g. Company wiki" autofocus></label>
        <label class="field"><span>Server URL</span><input class="input" id="xu" placeholder="https://mcp.example.com/sse" inputmode="url"></label>
        <label class="field"><span>Access token (optional)</span><input class="input" id="xt" type="password" placeholder="Bearer token, if the server needs one" autocomplete="off"></label>
        <p class="hint">Works with Claude: the AI can use this server's tools in any chat while it is turned on in the + menu.</p>`,
      actions: [{ label: 'Cancel' }, { label: 'Add connector', kind: 'primary', onClick: (a, el) => {
        const name = $('#xn', el).value.trim(); const url = $('#xu', el).value.trim();
        if (!name || !/^https:\/\//.test(url)) { toast('Add a name and an https:// URL'); return false; }
        const id = uid('cx'); N.S.customConnectors.push({ id, name, url, token: $('#xt', el).value.trim() || undefined, desc: url.replace(/^https:\/\//, ''), color: '#475569' }); N.S.connectors[id] = true; N.save(); N.render(); toast(name + ' added');
      } }]
    });
  }

  /* ================= SCHEDULER ================= */
  N.views.scheduler = function (el, top) {
    plain(top, 'Scheduled tasks');
    const list = N.S.schedules;
    const runs = N.S.chats.filter((c) => c.scheduleId).slice(0, 6);
    el.innerHTML = `<div class="page narrow">${head('Scheduled tasks', 'Nuvra runs these prompts for you on a schedule and saves each result as a chat.', `<button class="btn primary" id="ns">${icon('plus')}New task</button>`)}
      ${list.length ? `<div class="list">${list.map((s) => { const nx = s.on ? N.nextRun(s) : null; return `<div class="row" style="flex-wrap:wrap">
        <span class="tile" style="background:${s.on ? 'var(--soft)' : 'var(--sunk)'};color:${s.on ? 'var(--accent)' : 'var(--ink3)'}">${icon('clock', 20)}</span>
        <div class="grow" style="min-width:180px"><div class="r1">${esc(s.name)}</div><div class="r2">${esc(N.scheduleText(s))} · ${esc(N.modelById(s.model).name)}</div><div class="small ${s.on ? '' : 'muted'}" style="margin-top:2px">${s.on ? (nx ? 'Next run ' + N.fmtDateTime(nx) : 'No upcoming run') : 'Paused'}${s.lastRun ? ' · Last ran ' + N.timeAgo(s.lastRun) : ''}</div></div>
        <button class="switch" role="switch" aria-checked="${s.on}" data-tg="${s.id}" aria-label="${s.on ? 'Pause' : 'Resume'} ${esc(s.name)}"></button>
        <button class="ib" data-sm="${s.id}" aria-label="Task options">${icon('dots')}</button></div>`; }).join('')}</div>`
        : `<div class="card empty-state">${icon('clock', 28)}<p>No scheduled tasks yet. Get a daily brief, a weekly summary or a monthly report.</p></div>`}
      <h2 class="section-t" style="margin-top:28px">Recent runs</h2>
      ${runs.length ? `<div class="list">${runs.map((c) => `<button class="row" style="width:100%;border-left:0;border-right:0;border-top:0;background:transparent;text-align:left" data-c="${c.id}">${icon('check')}<span class="grow"><span class="r1" style="display:block">${esc(c.title)}</span><span class="r2" style="display:block">${N.fmtDateTime(c.createdAt)}</span></span>${icon('chevRight')}</button>`).join('')}</div>` : '<p class="muted small">Runs show here. Try "Run now" on a task.</p>'}
    </div>`;
    $('#ns', el).onclick = () => scheduleModal();
    $$('[data-tg]', el).forEach((b) => (b.onclick = () => { const s = list.find((x) => x.id === b.dataset.tg); s.on = !s.on; N.save(); N.render(); toast(s.on ? 'Task resumed' : 'Task paused'); }));
    $$('[data-c]', el).forEach((b) => (b.onclick = () => N.openChat(b.dataset.c)));
    $$('[data-sm]', el).forEach((b) => (b.onclick = () => {
      const s = list.find((x) => x.id === b.dataset.sm);
      menu(b, [
        { label: 'Run now', icon: 'play', onClick: () => runNow(s) },
        { label: 'Edit', icon: 'edit', onClick: () => scheduleModal(s) },
        { label: 'Duplicate', icon: 'copy', onClick: () => { N.S.schedules.push({ ...s, id: uid('s'), name: s.name + ' copy', runs: 0, lastRun: null }); N.save(); N.render(); } },
        '-', { label: 'Delete', icon: 'trash', danger: true, onClick: async () => { if (await N.confirmBox({ title: 'Delete task?', text: s.name + ' will stop running.', ok: 'Delete', danger: true })) { N.S.schedules = N.S.schedules.filter((x) => x !== s); N.save(); N.render(); } } }
      ], { align: 'right' });
    }));
  };
  function runNow(s) {
    if (N.ui.streaming) { toast('Wait for the current answer to finish'); return; }
    s.lastRun = Date.now(); s.runs = (s.runs || 0) + 1;
    N.newChat();
    N.S.settings.model = s.model;
    N.send(s.prompt).then(() => { const c = N.chatById(N.ui.chatId); if (c) { c.title = s.name + ' · ' + N.fmtDate(Date.now()); c.scheduleId = s.id; N.save(); N.render(); } });
  }
  function scheduleModal(s) {
    const isNew = !s;
    const d = s ? { ...s } : { name: '', prompt: '', repeat: 'daily', time: '09:00', day: 1, date: new Date(Date.now() + N.DAY).toISOString().slice(0, 10), model: N.S.settings.model, notify: ['app'], on: true };
    const view = (el) => {
      $('#sd-wrap', el).hidden = d.repeat !== 'weekly'; $('#sm-wrap', el).hidden = d.repeat !== 'monthly'; $('#so-wrap', el).hidden = d.repeat !== 'once';
      const nx = N.nextRun(d); $('#snext', el).textContent = nx ? 'Next run: ' + N.fmtDateTime(nx) : 'Pick a date in the future';
    };
    modal({
      title: isNew ? 'New scheduled task' : 'Edit task', wide: true,
      body: `<label class="field"><span>Name</span><input class="input" id="sn" value="${esc(d.name)}" placeholder="e.g. Daily planning" autofocus></label>
        <label class="field"><span>Prompt</span><textarea class="textarea" id="sp" placeholder="What should Nuvra do each time?">${esc(d.prompt)}</textarea></label>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:0 12px">
          <label class="field"><span>Repeat</span><select class="select" id="sr">${[['once', 'Once'], ['daily', 'Every day'], ['weekdays', 'Weekdays'], ['weekly', 'Every week'], ['monthly', 'Every month']].map(([v, l]) => `<option value="${v}" ${d.repeat === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          <label class="field"><span>Time</span><input class="input" type="time" id="st" value="${esc(d.time)}"></label>
          <label class="field" id="sd-wrap"><span>Day</span><select class="select" id="sd">${N.DAYS.map((n, i) => `<option value="${i}" ${+d.day === i ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
          <label class="field" id="sm-wrap"><span>Day of month</span><input class="input" type="number" min="1" max="28" id="sm" value="${esc(d.day || 1)}"></label>
          <label class="field" id="so-wrap"><span>Date</span><input class="input" type="date" id="so" value="${esc(d.date)}"></label>
          <label class="field"><span>Model</span><select class="select" id="smd">${N.MODELS.map((m) => `<option value="${m.id}" ${m.id === d.model ? 'selected' : ''}>${m.name}</option>`).join('')}</select></label>
        </div>
        <div class="field"><span>Notify me</span><div class="chips"><button type="button" class="chip" data-nt="app" aria-pressed="${d.notify.includes('app')}">In app</button><button type="button" class="chip" data-nt="email" aria-pressed="${d.notify.includes('email')}">Email</button><button type="button" class="chip" data-nt="push" aria-pressed="${d.notify.includes('push')}">Push</button></div></div>
        <p class="badge accent" id="snext" style="height:auto;padding:6px 10px"></p>`,
      actions: [{ label: 'Cancel' }, { label: isNew ? 'Create task' : 'Save', kind: 'primary', onClick: () => {
        if (!d.name.trim() || !d.prompt.trim()) { toast('Add a name and a prompt'); return false; }
        if (isNew) toast('Tasks run while Nuvra is open, and catch up when you open it again.', { long: true });
        if (isNew) N.S.schedules.unshift({ ...d, id: uid('s'), createdAt: Date.now(), runs: 0 }); else Object.assign(s, d);
        N.save(); N.render(); toast(isNew ? 'Task scheduled' : 'Task saved');
      } }],
      onMount: (el) => {
        const on = (id, k, num) => ($(id, el).oninput = $(id, el).onchange = (e) => { d[k] = num ? +e.target.value : e.target.value; view(el); });
        on('#sn', 'name'); on('#sp', 'prompt'); on('#sr', 'repeat'); on('#st', 'time'); on('#sd', 'day', 1); on('#sm', 'day', 1); on('#so', 'date'); on('#smd', 'model');
        $$('[data-nt]', el).forEach((b) => (b.onclick = () => { const t = b.dataset.nt; d.notify = d.notify.includes(t) ? d.notify.filter((x) => x !== t) : [...d.notify, t]; b.setAttribute('aria-pressed', d.notify.includes(t)); }));
        view(el);
      }
    });
  }
  N.copyText = copyText;

  /* ---------- plugins ---------- */
  N.views.plugins = function (el, top) {
    top.innerHTML = `<span class="ttl">Plugins</span>`;
    const cat = N.ui.plCat || 'All'; const q = (N.ui.plQ || '').toLowerCase();
    const cats = ['All', 'Installed', ...new Set(N.PLUGINS.map((p) => p.cat))];
    const list = N.PLUGINS.filter((p) => (cat === 'All' || p.cat === cat || (cat === 'Installed' && N.S.plugins[p.id])) && (p.name + p.desc).toLowerCase().includes(q));
    const n = N.PLUGINS.filter((p) => N.S.plugins[p.id]).length;
    el.innerHTML = `<div class="page">
      <div class="page-h"><div><h1>Plugins</h1><p>Add new abilities to Nuvra. ${n} installed. Use them from the + button in any chat.</p></div></div>
      <div class="hero-band"><span class="tile" style="background:rgba(255,255,255,.18);width:52px;height:52px;border-radius:16px">${icon('puzzle', 26)}</span><div><h2>Build your own plugin</h2><p>Package instructions, skills and connectors into one plugin and share it with your team.</p></div><button class="btn" id="pl-new">${icon('plus', 16)}Create plugin</button></div>
      <div class="toolbar"><div class="search">${icon('search', 17)}<input class="input" id="plq" placeholder="Search plugins" value="${esc(N.ui.plQ || '')}" aria-label="Search plugins"></div></div>
      <div class="chips" style="margin-bottom:16px">${cats.map((c) => `<button class="chip" data-pc="${esc(c)}" aria-pressed="${c === cat}">${esc(c)}</button>`).join('')}</div>
      <div class="grid">${list.map((p) => { const on = !!N.S.plugins[p.id]; return `<div class="card"><div class="card-top"><span class="tile tint" style="--c:${p.color}">${icon(p.icon, 20)}</span><div class="grow"><h3>${esc(p.name)}</h3><div class="small muted">${esc(p.cat)} · ${esc(p.installs)} installs</div></div>${on ? '<span class="badge good">Installed</span>' : ''}</div><p>${esc(p.desc)}</p>
        <div class="card-foot"><span class="stars">${icon('star', 13)}${p.rating}</span><span class="grow"></span>${on ? `<button class="btn sm" data-pl-try="${p.id}">Try it</button><button class="btn ghost sm" data-pl-rm="${p.id}">Remove</button>` : `<button class="btn primary sm" data-pl-add="${p.id}">${icon('plus', 15)}Add</button>`}</div></div>`; }).join('') || '<p class="muted">No plugins match.</p>'}</div>
      <p class="hint" style="margin-top:18px">Installed plugins are added to every chat. Type @ and the plugin name to call one.</p></div>`;
    const qi = $('#plq', el); qi.oninput = () => { N.ui.plQ = qi.value; const pos = qi.selectionStart; N.render(); const x = $('#plq'); x.focus(); x.setSelectionRange(pos, pos); };
    $$('[data-pc]', el).forEach((b) => (b.onclick = () => { N.ui.plCat = b.dataset.pc; N.render(); }));
    $$('[data-pl-add]', el).forEach((b) => (b.onclick = () => {
      const p = N.PLUGINS.find((x) => x.id === b.dataset.plAdd);
      modal({ title: 'Add ' + p.name + '?', body: `<div class="card-top" style="margin-bottom:12px"><span class="tile tint" style="--c:${p.color}">${icon(p.icon, 20)}</span><div class="grow"><b>${esc(p.name)}</b><div class="small muted">${esc(p.desc)}</div></div></div><p class="muted" style="margin:0">This plugin can read the messages you send it and the files you attach. You can remove it at any time.</p>`,
        actions: [{ label: 'Cancel' }, { label: 'Add plugin', kind: 'primary', onClick: () => { N.S.plugins[p.id] = true; N.save(); N.render(); toast(p.name + ' added'); } }] });
    }));
    $$('[data-pl-rm]', el).forEach((b) => (b.onclick = () => { N.S.plugins[b.dataset.plRm] = false; N.save(); N.render(); toast('Plugin removed'); }));
    $$('[data-pl-try]', el).forEach((b) => (b.onclick = () => { const p = N.PLUGINS.find((x) => x.id === b.dataset.plTry); N.newChat(); N.ui.draft = `@${p.name} `; N.render(); }));
    $('#pl-new', el).onclick = () => modal({ title: 'Create a plugin', body: `<label class="field"><span>Name</span><input class="input" id="pn2" placeholder="e.g. Sales helper"></label><label class="field"><span>What it does</span><textarea class="textarea" id="pd2" placeholder="Describe the job this plugin does"></textarea></label><p class="hint">In the full app you can bundle skills, connectors and slash commands into a plugin.</p>`,
      actions: [{ label: 'Cancel' }, { label: 'Create', kind: 'primary', onClick: (a, m) => { const n2 = $('#pn2', m).value.trim(); if (!n2) { toast('Give it a name'); return false; } const id = uid('pl'); N.PLUGINS.push({ id, name: n2, cat: 'Mine', icon: 'puzzle', color: '#7c3aed', rating: 5, installs: '1', desc: $('#pd2', m).value.trim() || 'Your own plugin.' }); N.S.plugins[id] = true; N.save(); N.render(); toast('Plugin created'); } }] });
  };

  /* ---------- skills ---------- */
  N.views.skills = function (el, top) {
    top.innerHTML = `<span class="ttl">Skills</span>`;
    const all = [...N.SKILLS, ...(N.S.customSkills || []).map((k) => ({ ...k, mine: true }))];
    const on = all.filter((k) => N.S.skills[k.id]).length;
    el.innerHTML = `<div class="page narrow">
      <div class="page-h"><div><h1>Skills</h1><p>Skills teach Nuvra how to do a job your way. Turned-on skills are used automatically when they fit. ${on} on.</p></div><button class="btn primary" id="sk-new">${icon('plus', 16)}New skill</button></div>
      <div class="list">${all.map((k) => `<div class="row"><span class="tile tint" style="--c:${k.color || 'var(--accent)'};width:38px;height:38px">${icon(k.icon || 'spark', 18)}</span><div class="grow"><div class="r1">${esc(k.name)} ${k.mine ? '<span class="badge accent">Yours</span>' : k.by === 'You' ? '<span class="badge">Custom</span>' : ''}</div><div class="r2">${esc(k.desc)}</div></div>${k.mine ? `<button class="ib sm" data-sk-del="${k.id}" aria-label="Delete ${esc(k.name)}">${icon('trash', 16)}</button>` : ''}<button class="switch" role="switch" aria-checked="${!!N.S.skills[k.id]}" data-sk="${k.id}" aria-label="${esc(k.name)}"></button></div>`).join('')}</div>
      <p class="hint" style="margin-top:14px">Tip: open the + menu in a chat to switch skills on or off for that chat.</p></div>`;
    $$('[data-sk]', el).forEach((b) => (b.onclick = () => { const id = b.dataset.sk; N.S.skills[id] = !N.S.skills[id]; b.setAttribute('aria-checked', !!N.S.skills[id]); N.save(); }));
    $$('[data-sk-del]', el).forEach((b) => (b.onclick = async () => { if (await N.confirmBox({ title: 'Delete skill?', text: 'This skill will be removed.', ok: 'Delete', danger: true })) { N.S.customSkills = N.S.customSkills.filter((k) => k.id !== b.dataset.skDel); delete N.S.skills[b.dataset.skDel]; N.save(); N.render(); } }));
    $('#sk-new', el).onclick = () => modal({ title: 'New skill', body: `<label class="field"><span>Name</span><input class="input" id="skn" placeholder="e.g. Weekly report"></label><label class="field"><span>When to use it</span><input class="input" id="skd" placeholder="e.g. When I ask for a weekly update"></label><label class="field"><span>Instructions</span><textarea class="textarea" id="ski" placeholder="Steps, format, tone and examples Nuvra should follow"></textarea></label>`,
      actions: [{ label: 'Cancel' }, { label: 'Create skill', kind: 'primary', onClick: (a, m) => { const n2 = $('#skn', m).value.trim(); if (!n2) { toast('Give the skill a name'); return false; } const id = uid('sk'); (N.S.customSkills = N.S.customSkills || []).push({ id, name: n2, desc: $('#skd', m).value.trim() || 'Custom skill', instructions: $('#ski', m).value.trim(), icon: 'wand', color: '#7c3aed' }); N.S.skills[id] = true; N.save(); N.render(); toast('Skill created'); } }] });
  };
})(window.N);
