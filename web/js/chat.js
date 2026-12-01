/* Nuvra — chat view, composer, streaming, canvas, share and export. */
(function (N) {
  'use strict';
  const { esc, uid, icon, $, $$, toast, modal, menu, md, copyText, logoMark } = N;
  N.views = N.views || {};
  N.ui = N.ui || {};

  /* ---------- helpers ---------- */
  const greeting = () => { const h = new Date().getHours(); return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const curChat = () => (N.ui.chatId ? N.chatById(N.ui.chatId) : null);
  const isStreaming = (chat) => N.ui.streaming && chat && N.ui.streaming.chatId === chat.id;

  function attHTML(a, removable) {
    return `<span class="att">${a.thumb ? `<img src="${esc(a.thumb)}" alt="">` : `<span class="fi">${icon('file', 17)}</span>`}<span style="min-width:0"><span class="nm" style="display:block">${esc(a.name)}</span><span class="sz">${N.fmtBytes(a.size || 0)}</span></span>${removable ? `<button type="button" class="ib sm" data-rm-att="${esc(a.id)}" aria-label="Remove ${esc(a.name)}">${icon('x', 15)}</button>` : ''}</span>`;
  }

  function msgHTML(m, chat, isLast) {
    if (m.role === 'user') {
      return `<div class="msg user" data-id="${m.id}"><div class="stack">
        ${m.attachments && m.attachments.length ? `<div class="attach-list">${m.attachments.map((a) => attHTML(a)).join('')}</div>` : ''}
        <div class="bubble">${esc(m.content)}</div>
        <div class="msg-actions">
          <button class="ib" data-act="copy" title="Copy" aria-label="Copy">${icon('copy', 16)}</button>
          <button class="ib" data-act="edit" title="Edit" aria-label="Edit message">${icon('edit', 16)}</button>
        </div></div></div>`;
    }
    const model = N.modelById(m.model);
    const art = m.artifactId ? N.artifactById(m.artifactId) : null;
    const body = md(m.content).html;
    const bot = chat.botId ? N.botById(chat.botId) : null;
    const steps = m.steps ? `<ul class="steps">${m.steps.map((s, i) => `<li class="${i === m.stepAt ? 'run' : ''}" style="${i > m.stepAt ? 'opacity:.4' : ''}"><span class="dot"></span>${esc(s)}${i < m.stepAt ? ' ✓' : ''}</li>`).join('')}</ul>` : '';
    return `<div class="msg ai ${isLast ? 'last' : ''}" data-id="${m.id}">
      <div class="mark">${bot ? `<span class="avatar" style="background:${bot.color};width:30px;height:30px;border-radius:9px">${esc(N.initials(bot.name))}</span>` : logoMark(30)}</div>
      <div class="body">
        <div class="meta"><b>${esc(bot ? bot.name : model.name)}</b>${m.demo ? '<span class="badge">Demo</span>' : m.modelId ? `<span class="badge" title="${esc(m.provider || '')}">${esc(m.modelId)}</span>` : ''}${m.edited ? '<span>· edited</span>' : ''}</div>
        ${steps}
        ${m.thinking ? `<details class="think" ${m.pending && !m.content ? 'open' : ''}><summary>${icon('bulb', 14)}${m.pending && !m.content ? 'Thinking…' : 'Thought process'}</summary><div class="tk">${esc(m.thinking.slice(-6000))}</div></details>` : ''}
        ${m.status ? `<div class="status-line"><span class="typing"><i></i><i></i><i></i></span>${esc(m.status)}</div>` : ''}
        ${m.sources ? `<div class="sources">${m.sources.map((s) => s.url && /^https?:/.test(s.url) ? `<a class="src" href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><div class="d">${icon('globe', 13)}${esc(s.domain)}</div><div class="tt">${esc(s.title)}</div></a>` : `<div class="src" role="note"><div class="d">${icon('globe', 13)}${esc(s.domain)}</div><div class="tt">${esc(s.title)}</div></div>`).join('')}</div>` : ''}
        ${m.image ? `<div class="gen-img">${m.image.src ? `<img src="${esc(m.image.src)}" alt="${esc(m.image.prompt || 'Generated image')}">` : m.image.svg}<button class="ib dl" data-act="dlimg" title="Download image" aria-label="Download image">${icon('download', 16)}</button></div>` : ''}
        ${m.music ? mediaCard('music', m.music) : ''}
        ${m.video ? mediaCard('video', m.video) : ''}
        ${m.pending && !m.content && !m.status && !m.steps ? '<span class="typing"><i></i><i></i><i></i></span>' : ''}
        <div class="md ${m.pending && m.content ? 'cursor' : ''}">${body}</div>
        ${art ? `<button class="art-card" data-open-art="${art.id}"><span class="tile">${icon(art.kind === 'code' ? 'code' : 'file', 20)}</span><span style="min-width:0;flex:1"><span class="a1" style="display:block">${esc(art.title)}</span><span class="a2">${art.kind === 'code' ? 'Code' : 'Document'} · Click to open in canvas</span></span>${icon('chevRight', 18)}</button>` : ''}
        ${m.pending ? '' : `<div class="msg-actions">
          <button class="ib" data-act="copy" title="Copy" aria-label="Copy answer">${icon('copy', 16)}</button>
          ${isLast ? `<button class="ib" data-act="regen" title="Regenerate" aria-label="Regenerate">${icon('refresh', 16)}</button>` : ''}
          <button class="ib ${m.feedback === 'up' ? 'on' : ''}" data-act="up" title="Good answer" aria-label="Good answer">${icon('up', 16)}</button>
          <button class="ib ${m.feedback === 'down' ? 'on' : ''}" data-act="down" title="Bad answer" aria-label="Bad answer">${icon('down', 16)}</button>
          ${canSpeak() ? `<button class="ib" data-act="speak" title="Read aloud" aria-label="Read aloud">${icon('volume', 16)}</button>` : ''}
          <button class="ib" data-act="share" title="Share" aria-label="Share">${icon('share', 16)}</button>
          ${m.content.includes('```') && !art ? `<button class="ib" data-act="canvas" title="Open in canvas" aria-label="Open in canvas">${icon('panel', 16)}</button>` : ''}
          <button class="ib" data-act="branch" title="Branch into a new chat" aria-label="Branch into a new chat">${icon('branch', 16)}</button>
        </div>${isLast && N.S.settings.followUps && !m.stopped ? `<div class="follow">${followUps(m).map((f) => `<button type="button" data-follow="${esc(f)}">${icon('spark', 14)}${esc(f)}</button>`).join('')}</div>` : ''}`}
      </div></div>`;
  }

  function mediaCard(kind, x) {
    if (kind === 'music') return `<div class="media-card music" data-media="music"><button class="play" data-act="play" aria-label="Play ${esc(x.title)}">${icon('play', 20)}</button>
      <div class="mc-b"><div class="mc-t">${esc(x.title)}</div><div class="mc-s">${esc(x.key)} · ${x.bpm} BPM · ${x.dur}s · ${esc(x.mood)}</div><div class="wave">${Array.from({ length: 36 }, (_, i) => `<i style="height:${20 + Math.round(70 * Math.abs(Math.sin((x.seed % 97) + i * 0.7) * Math.cos(i * 0.31)))}%"></i>`).join('')}</div><audio preload="none"></audio></div>
      <button class="btn sm" data-act="dlmusic">${icon('download', 15)}WAV</button></div>`;
    return `<div class="media-card video" data-media="video"><div class="vbox"><canvas width="640" height="360"></canvas><button class="play big" data-act="play" aria-label="Play video">${icon('play', 26)}</button></div>
      <div class="mc-row"><div class="mc-b"><div class="mc-t">${esc(x.title)}</div><div class="mc-s">${x.dur}s · with soundtrack</div></div><button class="btn sm" data-act="dlvideo">${icon('download', 15)}Download</button></div></div>`;
  }
  N.mediaCard = mediaCard;
  function followUps(m) {
    const c = m.content;
    if (m.music) return ['Make it faster', 'Make it sadder and slower', 'Make a 40 second version'];
    if (m.video) return ['Change the words', 'Use calmer music', 'Make another version'];
    if (m.image) return ['Make it more colourful', 'Try a 3D style', 'Make a square logo version'];
    if (/```/.test(c)) return ['Add comments to the code', 'Write tests for this', 'Explain it line by line'];
    if (/\|/.test(c)) return ['Which one should I pick?', 'Add a cost column', 'Turn this into a chart'];
    if (m.sources) return ['Summarise in 3 bullets', 'What are the risks?', 'Write a short report'];
    return ['Make it shorter', 'Give me an example', 'Turn this into a checklist'];
  }

  /* ---------- top bar ---------- */
  function modelButton() {
    const model = N.modelById(N.S.settings.model);
    const [a, b] = model.name.split(' ');
    return `<button class="model-btn" id="model-btn" aria-haspopup="menu">${esc(a)} <span class="ver">${esc(b)}</span>${icon('chevDown', 16)}</button>`;
  }
  function openModelMenu(anchor) {
    const items = [{ head: 'Model' }];
    N.MODELS.forEach((m) => {
      const locked = !N.canUse(m);
      items.push({ label: m.name, sub: m.desc + ' · ' + m.ctx + ' context', checked: N.S.settings.model === m.id, badge: locked ? 'Pro' : '', onClick: () => {
        if (locked) { toast(m.name + ' needs the Pro plan', { action: 'See plans', onAction: () => N.go('plans') }); return; }
        N.S.settings.model = m.id; N.save(); N.render();
      } });
    });
    items.push('-', { label: N.ui.temp ? 'Turn off temporary chat' : 'Temporary chat', sub: "Won't be saved to history or memory", icon: 'incognito', checked: !!N.ui.temp, onClick: () => { N.ui.temp = !N.ui.temp; if (!curChat() || !curChat().messages.length) N.render(); toast(N.ui.temp ? 'Temporary chat on' : 'Temporary chat off'); } });
    menu(anchor, items, { cls: 'wide' });
  }

  /* ---------- chat menu (used by sidebar too) ---------- */
  N.chatMenu = function (anchor, chat, opts = {}) {
    menu(anchor, [
      { label: 'Share', icon: 'share', onClick: () => shareModal(chat) },
      { label: 'Rename', icon: 'edit', onClick: async () => { const v = await N.promptBox({ title: 'Rename chat', label: 'Chat name', value: chat.title }); if (v) { chat.title = v; N.save(); N.render(); } } },
      { label: chat.pinned ? 'Unpin' : 'Pin', icon: 'pin', onClick: () => { chat.pinned = !chat.pinned; N.save(); N.render(); } },
      { label: 'Move to folder', icon: 'folder', onClick: () => moveToFolder(chat) },
      { label: 'Add to project', icon: 'project', onClick: () => moveToProject(chat) },
      { label: 'Export', icon: 'download', onClick: () => exportModal(chat) },
      { label: 'Invite to chat', icon: 'users', onClick: () => groupModal(chat) },
      '-',
      { label: 'Archive', icon: 'archive', onClick: () => { chat.archived = true; N.save(); if (N.ui.chatId === chat.id) N.newChat(); else N.render(); toast('Chat archived', { action: 'Undo', onAction: () => { chat.archived = false; N.save(); N.render(); } }); } },
      { label: 'Delete', icon: 'trash', danger: true, onClick: () => N.deleteChat(chat) }
    ], opts);
  };
  N.deleteChat = async function (chat) {
    const ok = await N.confirmBox({ title: 'Delete chat?', text: `"${chat.title}" will be deleted for good.`, ok: 'Delete', danger: true });
    if (!ok) return;
    N.S.chats = N.S.chats.filter((c) => c.id !== chat.id); N.save();
    if (N.ui.chatId === chat.id) N.newChat(); else N.render();
    toast('Chat deleted');
  };
  function moveToFolder(chat) {
    const m = modal({
      title: 'Move to folder',
      body: `<div class="list">${[{ id: '', name: 'No folder' }, ...N.S.folders].map((f) => `<button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-f="${f.id}">${icon('folder')}<span class="grow r1">${esc(f.name)}</span>${(chat.folderId || '') === f.id ? icon('check') : ''}</button>`).join('')}</div>
        <button class="btn ghost" style="margin-top:10px" data-newf>${icon('plus')}New folder</button>`,
      onMount: (el, api) => {
        el.querySelectorAll('[data-f]').forEach((b) => (b.onclick = () => { chat.folderId = b.dataset.f || null; N.save(); api.close(); N.render(); toast('Moved'); }));
        el.querySelector('[data-newf]').onclick = async () => { api.close(); const n = await N.promptBox({ title: 'New folder', label: 'Folder name', ok: 'Create' }); if (n) { const f = { id: uid('f'), name: n, open: true }; N.S.folders.push(f); chat.folderId = f.id; N.save(); N.render(); } };
      }
    });
    return m;
  }
  function moveToProject(chat) {
    modal({
      title: 'Add to project',
      body: N.S.projects.length ? `<div class="list">${[{ id: '', name: 'No project', color: 'var(--line2)' }, ...N.S.projects].map((p) => `<button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-p="${p.id}"><span class="avatar" style="width:12px;height:12px;background:${p.color}"></span><span class="grow r1">${esc(p.name)}</span>${(chat.projectId || '') === p.id ? icon('check') : ''}</button>`).join('')}</div>` : '<p class="muted">No projects yet. Create one on the Projects page.</p>',
      onMount: (el, api) => el.querySelectorAll('[data-p]').forEach((b) => (b.onclick = () => { chat.projectId = b.dataset.p || null; N.save(); api.close(); N.render(); toast(chat.projectId ? 'Added to project' : 'Removed from project'); }))
    });
  }
  function exportModal(chat) {
    const fmts = [['pdf', 'PDF', 'Print or save as a PDF file', 'file'], ['doc', 'Word document', '.doc file that opens in Word', 'file'], ['md', 'Markdown', '.md text with formatting', 'code'], ['txt', 'Plain text', '.txt file', 'file'], ['json', 'Nuvra chat file', 'Can be imported back into Nuvra', 'database']];
    modal({
      title: 'Export chat',
      body: `<div class="list">${fmts.map(([id, n, d, ic]) => `<button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-xf="${id}">${icon(ic)}<span class="grow"><span class="r1" style="display:block">${n}</span><span class="r2">${d}</span></span>${icon('download', 16)}</button>`).join('')}</div>`,
      onMount: (el, api) => el.querySelectorAll('[data-xf]').forEach((b) => (b.onclick = () => { api.close(); N.exportChat(chat, b.dataset.xf); }))
    });
  }
  N.exportModal = exportModal;
  function shareModal(chat) {
    const text = N.chatToText(chat, 'txt');
    const canShare = !!(navigator.share || (window.NuvraAndroid && window.NuvraAndroid.share));
    modal({
      title: 'Share chat',
      body: `<p class="muted" style="margin-top:0">Send "${esc(chat.title)}" to anyone. They can read it, or open the chat file in their own Nuvra and keep chatting.</p>
        <div class="list">
          ${canShare ? `<button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-sh="native">${icon('share')}<span class="grow"><span class="r1" style="display:block">Share as text</span><span class="r2">Send through any app on your device</span></span></button>` : ''}
          <button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-sh="copy">${icon('copy')}<span class="grow"><span class="r1" style="display:block">Copy the whole chat</span><span class="r2">Paste it anywhere</span></span></button>
          <button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-sh="file">${icon('download')}<span class="grow"><span class="r1" style="display:block">Save a chat file</span><span class="r2">Others can import it into Nuvra</span></span></button>
          <button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-sh="pdf">${icon('file')}<span class="grow"><span class="r1" style="display:block">Save as PDF</span><span class="r2">Good for printing or email</span></span></button>
        </div>`,
      onMount: (el, api) => {
        el.querySelectorAll('[data-sh]').forEach((b) => (b.onclick = async () => {
          const k = b.dataset.sh; api.close();
          if (k === 'copy') copyText(text);
          else if (k === 'file') N.exportChat(chat, 'json');
          else if (k === 'pdf') N.exportChat(chat, 'pdf');
          else if (k === 'native') {
            if (window.NuvraAndroid && window.NuvraAndroid.share) { window.NuvraAndroid.share(chat.title, text.slice(0, 90000)); return; }
            try { await navigator.share({ title: chat.title, text: text.slice(0, 90000) }); } catch (e) { /* closed */ }
          }
        }));
      }
    });
  }
  function groupModal(chat) {
    modal({
      title: 'Invite to chat',
      body: `<p class="muted" style="margin-top:0">Send people a copy of this chat. When they open it in Nuvra, they get the whole conversation and can carry it on with their own AI.</p>
        <div class="list">
          <button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-g="send">${icon('users')}<span class="grow"><span class="r1" style="display:block">Send a copy</span><span class="r2">Saves a chat file you can send in any app</span></span></button>
          <button class="row" style="width:100%;border:0;background:transparent;text-align:left" data-g="import">${icon('upload')}<span class="grow"><span class="r1" style="display:block">Open a chat someone sent you</span><span class="r2">Pick a .nuvra.json file</span></span></button>
        </div>
        <p class="hint">Live group chat, where everyone types in the same chat at once, needs a Nuvra account server. It is not turned on in this version.</p>`,
      onMount: (el, api) => {
        el.querySelector('[data-g="send"]').onclick = () => { api.close(); N.exportChat(chat, 'json'); };
        el.querySelector('[data-g="import"]').onclick = () => { api.close(); N.importChatFile(); };
      }
    });
  }
  N.groupModal = groupModal;
  N.shareModal = shareModal;

  /* ---------- composer ---------- */
  const canSpeak = () => typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  function composerHTML(placeholder) {
    const t = N.S.settings.tools;
    const st = N.STYLES.find((x) => x.id === N.S.settings.styleId);
    const pills = N.TOOLS.filter((x) => x.id !== 'canvas' && t[x.id]).map((x) => `<button type="button" class="tool-pill" data-off-tool="${x.id}" title="Turn off ${esc(x.name)}">${icon(x.icon, 14)}${esc(x.name)}${icon('x', 13)}</button>`).join('')
      + (st && st.id !== 'normal' ? `<button type="button" class="tool-pill" data-off-style title="Back to Normal style">${icon('feather', 14)}${esc(st.name)}${icon('x', 13)}</button>` : '');
    const streaming = isStreaming(curChat());
    const hasText = !!(N.ui.draft || '').trim() || (N.ui.pending || []).length;
    return `<div class="composer-wrap"><form class="composer" id="composer" autocomplete="off">
      <div class="pending">${(N.ui.pending || []).map((a) => attHTML(a, true)).join('')}</div>
      <label class="sr" for="prompt">Message</label>
      <textarea id="prompt" rows="1" placeholder="${esc(placeholder)}">${esc(N.ui.draft || '')}</textarea>
      <div class="cbar">
        <button type="button" class="plus" id="plus" title="Add files, tools and more" aria-label="Add files, tools and more" aria-haspopup="menu" aria-expanded="false">${icon('plus', 20)}</button>
        <div class="pills">${pills}</div>
        <span class="grow"></span>
        <button type="button" class="ib mic" id="mic" title="Dictate" aria-label="Dictate">${icon('mic')}</button>
        ${streaming ? `<button type="button" class="send" id="stop" title="Stop" aria-label="Stop generating">${icon('stop', 16)}</button>`
          : `<button type="submit" class="send" id="send" title="Send" aria-label="Send" ${hasText ? '' : 'hidden disabled'}>${icon('send', 19)}</button><button type="button" class="send voice" id="voice" title="Voice mode" aria-label="Start voice mode" ${hasText ? 'hidden' : ''}>${icon('voice', 19)}</button>`}
      </div></form>
      <p class="disclaimer">${N.ui.temp ? 'Temporary chat: not saved to history. ' : ''}${N.isLive() ? `Answers come from ${esc(N.liveName())}. AI can make mistakes, so check important info.` : 'Demo mode: sample answers. <button type="button" class="linkish" id="go-live">Add an API key</button> for real AI.'}</p></div>`;
  }

  function pickFiles(accept, capture) {
    const fi = $('#file-input'); fi.value = '';
    fi.accept = accept || ''; if (capture) fi.setAttribute('capture', capture); else fi.removeAttribute('capture');
    fi.onchange = () => addFiles(fi.files); fi.click();
  }

  function bindComposer(root) {
    const form = $('#composer', root); if (!form) return;
    const ta = $('#prompt', form); const send = $('#send', form); const voice = $('#voice', form);
    const sync = () => {
      ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 240) + 'px';
      const has = !!ta.value.trim() || !!(N.ui.pending || []).length;
      if (send) { send.disabled = !has; send.hidden = !has; }
      if (voice) voice.hidden = has;
      N.ui.draft = ta.value;
    };
    ta.addEventListener('input', sync); sync();
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && N.S.settings.sendOnEnter && !e.isComposing && window.matchMedia('(hover:hover)').matches) { e.preventDefault(); form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit')); }
    });
    form.addEventListener('submit', (e) => { e.preventDefault(); const v = ta.value.trim(); if (!v && !(N.ui.pending || []).length) return; N.send(v || 'Please look at the attached file.'); });
    const stop = $('#stop', form); if (stop) stop.onclick = () => N.ui.streaming && N.ui.streaming.ctrl.abort();
    const plus = $('#plus', form);
    plus.onclick = () => { if (plus.getAttribute('aria-expanded') === 'true') { N.closeMenu(); return; } plusMenu(plus); };
    if (voice) voice.onclick = voiceMode;
    $$('[data-off-tool]', form).forEach((b) => (b.onclick = () => { N.S.settings.tools[b.dataset.offTool] = false; N.save(); N.render(); }));
    const os = $('[data-off-style]', form); if (os) os.onclick = () => { N.S.settings.styleId = 'normal'; N.save(); N.render(); };
    $$('[data-rm-att]', form).forEach((b) => (b.onclick = () => { N.ui.pending = N.ui.pending.filter((a) => a.id !== b.dataset.rmAtt); N.render(); }));
    const gl = $('#go-live', root); if (gl) gl.onclick = () => N.openSettings('models');
    const mic = $('#mic', form);
    mic.onclick = () => {
      if (mic.classList.contains('listening')) { N.ui.rec && N.ui.rec.stop(); return; }
      const rec = N.listen({
        onText: (t, final) => { ta.value = (mic.dataset.base || '') + t; sync(); if (final) mic.dataset.base = ta.value + ' '; },
        onEnd: () => { mic.classList.remove('listening'); mic.setAttribute('aria-label', 'Dictate'); ta.focus(); }
      });
      if (!rec) return;
      mic.dataset.base = ta.value ? ta.value.replace(/\s*$/, ' ') : '';
      mic.classList.add('listening'); mic.setAttribute('aria-label', 'Stop dictating');
    };
    ['dragenter', 'dragover'].forEach((ev) => form.addEventListener(ev, (e) => { e.preventDefault(); form.classList.add('drag'); }));
    ['dragleave', 'drop'].forEach((ev) => form.addEventListener(ev, (e) => { e.preventDefault(); form.classList.remove('drag'); }));
    form.addEventListener('drop', (e) => e.dataTransfer && e.dataTransfer.files.length && addFiles(e.dataTransfer.files));
    ta.addEventListener('paste', (e) => { const f = e.clipboardData && e.clipboardData.files; if (f && f.length) { e.preventDefault(); addFiles(f); } });
    if (window.matchMedia('(hover:hover)').matches && !N.ui.noFocus) ta.focus();
    N.ui.noFocus = false;
  }

  /* the "+" menu: files, camera, tools, connectors, plugins, skills, styles and bots */
  const coarse = () => !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  function plusMenu(anchor) {
    const t = N.S.settings.tools;
    const toolToggle = (id) => {
      const x = N.TOOLS.find((k) => k.id === id);
      return { label: x.name, sub: coarse() ? x.desc : undefined, icon: x.icon, toggle: !!t[id], onClick: (on) => {
        t[id] = on; if (id === 'research' && on) t.web = false; if (id === 'web' && on) t.research = false;
        if (on && ['image', 'music', 'video'].includes(id)) ['image', 'music', 'video'].forEach((k) => { if (k !== id) t[k] = false; });
        N.save(); refreshComposer();
      } };
    };
    const conn = N.CONNECTOR_CATALOG.filter((c) => N.S.connectors[c.id]);
    const custom = N.S.customConnectors || [];
    N.ui.connOff = N.ui.connOff || {};
    const connItems = [
      ...conn.map((c) => ({ label: c.name, dot: c.color, letter: N.initials(c.name), toggle: !N.ui.connOff[c.id], onClick: (on) => { N.ui.connOff[c.id] = !on; } })),
      ...custom.map((c) => ({ label: c.name, icon: 'plug', toggle: !N.ui.connOff[c.id], onClick: (on) => { N.ui.connOff[c.id] = !on; } })),
      ...(conn.length || custom.length ? ['-'] : [{ head: 'Nothing connected yet' }]),
      { label: 'Add connectors', icon: 'plus', onClick: () => N.go('connectors') }
    ];
    const plugs = N.PLUGINS.filter((p) => N.S.plugins[p.id]);
    const plugItems = [
      ...plugs.map((p) => ({ label: p.name, sub: p.desc, icon: p.icon, color: p.color, onClick: () => { N.ui.draft = `@${p.name} `; refreshComposer(true); toast(p.name + ' will help with your next message'); } })),
      ...(plugs.length ? ['-'] : []),
      { label: 'Browse plugins', icon: 'grid', onClick: () => N.go('plugins') }
    ];
    const allSkills = [...N.SKILLS, ...(N.S.customSkills || [])];
    const skillItems = [
      { head: 'Skills Nuvra can use' },
      ...allSkills.slice(0, 8).map((k) => ({ label: k.name, icon: k.icon || 'spark', color: k.color, toggle: !!N.S.skills[k.id], onClick: (on) => { N.S.skills[k.id] = on; N.save(); } })),
      '-',
      { label: 'Manage skills', icon: 'settings', onClick: () => N.go('skills') }
    ];
    const styleItems = [
      ...N.STYLES.map((x) => ({ label: x.name, sub: x.desc, checked: N.S.settings.styleId === x.id, onClick: () => { N.S.settings.styleId = x.id; N.save(); refreshComposer(); toast('Style: ' + x.name); } })),
      '-',
      { label: 'Personalize Nuvra', icon: 'user', onClick: () => N.openSettings('personal') }
    ];
    const projItems = N.S.projects.some((p) => p.files.length)
      ? N.S.projects.filter((p) => p.files.length).flatMap((p) => [{ head: p.name }, ...p.files.map((f) => ({ label: f.name, sub: N.fmtBytes(f.size), icon: 'file', onClick: () => { (N.ui.pending = N.ui.pending || []).push({ id: uid('att'), name: f.name, size: f.size, type: f.type }); refreshComposer(true); } }))])
      : [{ head: 'No project files yet' }, { label: 'Open projects', icon: 'project', onClick: () => N.go('projects') }];
    const botItems = [...N.S.bots.slice(0, 6).map((b) => ({ label: b.name, sub: b.description, dot: b.color, letter: N.initials(b.name), onClick: () => N.newChat({ botId: b.id }) })), '-', { label: 'Explore bots', icon: 'bot', onClick: () => N.go('bots') }];
    const items = [
      ...(coarse() ? [
        { label: 'Camera', icon: 'camera', onClick: () => pickFiles('image/*', 'environment') },
        { label: 'Photos', icon: 'image', onClick: () => pickFiles('image/*') },
        { label: 'Files', icon: 'clip', onClick: () => pickFiles('') }
      ] : [{ label: 'Add photos and files', icon: 'clip', right: 'Ctrl U', onClick: () => pickFiles('') }]),
      { label: 'Add from a project', icon: 'project', items: projItems },
      '-',
      toolToggle('image'),
      toolToggle('music'),
      toolToggle('video'),
      toolToggle('research'),
      toolToggle('web'),
      toolToggle('think'),
      { label: 'More tools', icon: 'grid', items: [toolToggle('agent'), toolToggle('study'), toolToggle('code'), toolToggle('canvas')] },
      '-',
      { label: 'Connectors', icon: 'plug', right: conn.length + custom.length ? String(conn.length + custom.length) : '', items: connItems },
      { label: 'Plugins', icon: 'puzzle', right: plugs.length ? String(plugs.length) : '', items: plugItems },
      { label: 'Skills', icon: 'spark', right: String(allSkills.filter((k) => N.S.skills[k.id]).length), items: skillItems },
      { label: 'Use style', icon: 'feather', right: (N.STYLES.find((x) => x.id === N.S.settings.styleId) || N.STYLES[0]).name, items: styleItems },
      { label: 'Chat with a bot', icon: 'bot', items: botItems }
    ];
    anchor.setAttribute('aria-expanded', 'true');
    menu(anchor, items, { above: true, cls: 'wide', title: 'Add to chat', onClose: () => anchor.isConnected && anchor.setAttribute('aria-expanded', 'false') });
  }
  N.plusMenu = plusMenu; N.pickFiles = pickFiles;
  // re-render only the composer bar so an open menu keeps its place
  function refreshComposer(full) {
    if (full) { N.render(); return; }
    const form = $('#composer'); if (!form) return;
    const t = N.S.settings.tools; const st = N.STYLES.find((x) => x.id === N.S.settings.styleId);
    const pills = $('.pills', form);
    pills.innerHTML = N.TOOLS.filter((x) => x.id !== 'canvas' && t[x.id]).map((x) => `<button type="button" class="tool-pill" data-off-tool="${x.id}" title="Turn off ${esc(x.name)}">${icon(x.icon, 14)}${esc(x.name)}${icon('x', 13)}</button>`).join('')
      + (st && st.id !== 'normal' ? `<button type="button" class="tool-pill" data-off-style title="Back to Normal style">${icon('feather', 14)}${esc(st.name)}${icon('x', 13)}</button>` : '');
    $$('[data-off-tool]', pills).forEach((b) => (b.onclick = () => { N.S.settings.tools[b.dataset.offTool] = false; N.save(); refreshComposer(); }));
    const os = $('[data-off-style]', pills); if (os) os.onclick = () => { N.S.settings.styleId = 'normal'; N.save(); refreshComposer(); };
  }
  /* speech to text (browser speech recognition) */
  N.listen = function ({ onText, onEnd, lang }) {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { toast('Voice typing is not available here. Use the microphone key on your keyboard instead.', { long: true }); return null; }
    const rec = new SR(); rec.lang = lang || navigator.language || 'en-US'; rec.interimResults = true; rec.continuous = false;
    rec.onresult = (e) => { let t = ''; let fin = false; for (let i = e.resultIndex; i < e.results.length; i++) { t += e.results[i][0].transcript; if (e.results[i].isFinal) fin = true; } onText && onText(t, fin); };
    rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('Allow the microphone to use voice'); else if (e.error !== 'no-speech' && e.error !== 'aborted') toast('Voice error: ' + e.error); };
    rec.onend = () => { N.ui.rec = null; onEnd && onEnd(); };
    try { rec.start(); N.ui.rec = rec; } catch (e) { toast('Could not start the microphone'); return null; }
    return rec;
  };
  function voiceMode() {
    let alive = true; let muted = false;
    const say = (text) => new Promise((res) => {
      if (!canSpeak() || !text) return res();
      const u = new SpeechSynthesisUtterance(text.replace(/```[\s\S]*?```/g, ' ').replace(/[#*`>|_]/g, ' ').slice(0, 1500));
      u.onend = res; u.onerror = res; speechSynthesis.cancel(); speechSynthesis.speak(u);
    });
    const m = modal({
      title: 'Voice mode', onClose: () => { alive = false; N.ui.rec && N.ui.rec.abort(); canSpeak() && speechSynthesis.cancel(); },
      body: `<div class="vmode"><div class="voice-orb" aria-hidden="true"></div><p class="vs" id="vs" aria-live="polite">Starting…</p><p class="hint" id="vt" style="min-height:1.4em"></p>
        <div class="vrow"><button class="ib" id="vmute" aria-label="Pause listening" title="Pause">${icon('mic', 22)}</button><button class="ib end" id="vend" aria-label="End voice mode" title="End">${icon('x', 22)}</button></div>
        <p class="hint">Talk, then pause. Nuvra answers out loud.</p></div>`,
      onMount: (el, api) => {
        const vs = $('#vs', el), vt = $('#vt', el);
        $('#vend', el).onclick = () => api.close();
        const loop = () => {
          if (!alive || muted) return;
          vs.textContent = 'Listening…'; let heard = '';
          const rec = N.listen({ onText: (t) => { heard = t; vt.textContent = t; }, onEnd: async () => {
            if (!alive) return;
            if (!heard.trim()) { if (!muted) setTimeout(loop, 300); return; }
            vs.textContent = 'Thinking…';
            await N.send(heard.trim());
            if (!alive) return;
            const c = curChat(); const last = c && c.messages[c.messages.length - 1];
            vs.textContent = 'Speaking…'; vt.textContent = '';
            await say(last && last.role === 'assistant' ? last.content : '');
            if (alive) loop();
          } });
          if (!rec) { vs.textContent = 'Voice is not available on this device.'; }
        };
        $('#vmute', el).onclick = (e) => { muted = !muted; e.currentTarget.classList.toggle('on', muted); if (muted) { N.ui.rec && N.ui.rec.abort(); vs.textContent = 'Paused'; } else loop(); };
        setTimeout(loop, 300);
      }
    });
    return m;
  }
  async function addFiles(list) {
    const files = Array.from(list).slice(0, 10);
    N.ui.pending = N.ui.pending || [];
    for (const f of files) {
      if (f.size > 25 * 1048576) { toast(f.name + ' is over 25 MB'); continue; }
      const a = { id: uid('att'), name: f.name, size: f.size, type: f.type };
      if (/^image\//.test(f.type)) a.thumb = await thumb(f).catch(() => null);
      await N.readFile(f, a.id);
      N.ui.pending.push(a);
    }
    N.render();
  }
  function thumb(file) {
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); const s = 96 / Math.max(img.width, img.height); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', 0.7)); }; img.onerror = rej; img.src = r.result; };
      r.onerror = rej; r.readAsDataURL(file);
    });
  }

  /* ---------- sending and streaming ---------- */
  N.send = async function (text) {
    let chat = curChat();
    if (chat && isStreaming(chat)) return;
    if (N.ui.streaming) { toast('Wait for the current answer to finish'); return; }
    if (!chat) {
      chat = { id: uid('c'), title: N.titleFrom(text), createdAt: Date.now(), updatedAt: Date.now(), pinned: false, folderId: null, projectId: N.ui.newProjectId || null, botId: N.ui.newBotId || null, archived: false, temp: !!N.ui.temp, messages: [] };
      N.S.chats.unshift(chat); N.ui.chatId = chat.id;
    }
    chat.messages.push({ id: uid('m'), role: 'user', content: text, createdAt: Date.now(), attachments: N.ui.pending && N.ui.pending.length ? N.ui.pending : undefined });
    chat.updatedAt = Date.now();
    N.ui.pending = []; N.ui.draft = '';
    N.S.usage.daily[N.S.usage.daily.length - 1]++;
    N.save(); N.render();
    await runAssistant(chat);
  };

  // run a prompt without leaving the current screen (used by scheduled tasks)
  N.runInBackground = async function (prompt, title, extra = {}) {
    if (N.ui.streaming) return false;
    const chat = { id: uid('c'), title: title || N.titleFrom(prompt), createdAt: Date.now(), updatedAt: Date.now(), pinned: false, folderId: null, projectId: null, botId: null, archived: false, messages: [], ...extra };
    chat.messages.push({ id: uid('m'), role: 'user', content: prompt, createdAt: Date.now() });
    N.S.chats.unshift(chat); N.save(); N.renderSidebar();
    await runAssistant(chat);
    return chat;
  };
  async function runAssistant(chat) {
    const live = N.isLive();
    const am = { id: uid('m'), role: 'assistant', content: '', createdAt: Date.now(), model: N.S.settings.model, pending: true, demo: !live || undefined };
    chat.messages.push(am);
    const ctrl = new AbortController();
    N.ui.streaming = { chatId: chat.id, ctrl };
    N.render();
    const lastUser = [...chat.messages].reverse().find((m) => m.role === 'user');
    const ctx = {
      messages: chat.messages.filter((m) => m !== am), model: am.model, tools: { ...N.S.settings.tools },
      bot: chat.botId ? N.botById(chat.botId) : null, project: chat.projectId ? N.projectById(chat.projectId) : null,
      attachments: lastUser && lastUser.attachments, userName: N.S.user.name, style: N.S.settings.style, signal: ctrl.signal,
      prompt: lastUser ? lastUser.content : '', temp: !!chat.temp
    };
    const media = N.mediaIntent(ctx.prompt, ctx.tools);
    const source = live ? N.runLive(ctx) : media === 'music' ? N.musicReply(ctx.prompt, ctx, null) : media === 'video' ? N.videoReply(ctx.prompt, ctx, null) : N.getProvider().stream(ctx);
    let raf = 0;
    const paint = () => { raf = 0; updateMsg(chat, am); };
    try {
      for await (const ev of source) {
        if (ev.type === 'text') am.content += ev.delta;
        else if (ev.type === 'thinking') am.thinking = (am.thinking || '') + ev.delta;
        else if (ev.type === 'model') { am.modelId = ev.id; am.provider = ev.provider; }
        else if (ev.type === 'music') am.music = ev.music;
        else if (ev.type === 'video') am.video = ev.video;
        else if (ev.type === 'status') am.status = ev.text;
        else if (ev.type === 'steps') { am.steps = ev.steps; am.stepAt = ev.at; }
        else if (ev.type === 'sources') am.sources = ev.items;
        else if (ev.type === 'image') { am.image = ev.image; N.S.images.unshift({ id: ev.image.id, prompt: ev.image.prompt, svg: ev.image.svg, src: ev.image.src, chatId: chat.id, createdAt: Date.now() }); }
        else if (ev.type === 'memory') { if (N.S.settings.memoryOn && !chat.temp) { N.S.memories.unshift({ id: uid('mem'), text: ev.text, createdAt: Date.now() }); toast('Memory updated', { action: 'Manage', onAction: () => N.openSettings('memory') }); } }
        else if (ev.type === 'artifact') {
          const a = { id: uid('a'), ...ev.artifact, chatId: chat.id, createdAt: Date.now() };
          N.S.artifacts.unshift(a); am.artifactId = a.id;
          if (N.S.settings.tools.canvas && N.ui.chatId === chat.id) N.openCanvas(a.id);
        }
        if (!raf) raf = requestAnimationFrame(paint);
      }
    } catch (e) {
      if (!ctrl.signal.aborted) { am.error = true; am.content += (am.content ? '\n\n' : '') + '**Could not answer.** ' + (e && e.message ? e.message : 'Something went wrong.'); }
    }
    if (ctrl.signal.aborted) { am.stopped = true; am.content += am.content ? '\n\n*Stopped.*' : '*Stopped before answering.*'; }
    am.pending = false; delete am.status;
    if (am.steps) am.stepAt = am.steps.length;
    chat.updatedAt = Date.now();
    N.ui.streaming = null;
    N.save();
    if (N.ui.view === 'chat' && N.ui.chatId === chat.id) { N.ui.noFocus = !window.matchMedia('(hover:hover)').matches; N.render(); }
    else if (N.S.settings.notify.replies) toast('Answer ready in "' + chat.title + '"', { action: 'Open', onAction: () => N.openChat(chat.id) });
  }

  function updateMsg(chat, m) {
    if (N.ui.view !== 'chat' || N.ui.chatId !== chat.id) return;
    const el = document.querySelector(`.msg[data-id="${m.id}"]`); if (!el) return;
    const th = $('#thread'); const near = th && th.scrollHeight - th.scrollTop - th.clientHeight < 140;
    const open = el.querySelector('details.think') && el.querySelector('details.think').open;
    el.outerHTML = msgHTML(m, chat, true);
    if (open) { const d = document.querySelector(`.msg[data-id="${m.id}"] details.think`); if (d) d.open = true; }
    if (m.video) N.paintVideoPosters(th);
    if (th && near) th.scrollTop = th.scrollHeight;
  }

  /* ---------- the view ---------- */
  N.views.chat = function (el, top) {
    const chat = curChat();
    if (chat && (chat.archived || !N.S.chats.includes(chat))) { N.ui.chatId = null; return N.views.chat(el, top); }
    const bot = chat ? (chat.botId && N.botById(chat.botId)) : (N.ui.newBotId && N.botById(N.ui.newBotId));
    const project = chat ? (chat.projectId && N.projectById(chat.projectId)) : (N.ui.newProjectId && N.projectById(N.ui.newProjectId));
    el.className = 'view chat-view';

    const hasArt = chat && chat.messages.some((m) => m.artifactId);
    top.innerHTML = `${modelButton()}
      ${project ? `<button class="badge accent" style="border:0;cursor:pointer" id="proj-badge">${icon('project', 13)}${esc(project.name)}</button>` : ''}
      ${chat && chat.temp ? '<span class="badge warn">Temporary</span>' : ''}
      <span class="grow"></span>
      ${hasArt ? `<button class="ib ${N.ui.canvasId ? 'on' : ''}" id="canvas-btn" title="Canvas" aria-label="Toggle canvas">${icon('panel')}</button>` : ''}
      ${chat && chat.messages.length ? `<button class="btn ghost sm" id="share-btn">${icon('share', 16)}<span class="hide-sm">Share</span></button><button class="ib" id="chat-more" aria-label="Chat options">${icon('dots')}</button>`
        : `<button class="ib ${N.ui.temp ? 'on' : ''}" id="temp-btn" title="Temporary chat" aria-label="Temporary chat">${icon('incognito')}</button>`}`;
    $('#model-btn', top).onclick = (e) => openModelMenu(e.currentTarget);
    if ($('#proj-badge', top)) $('#proj-badge', top).onclick = () => { N.ui.projectId = project.id; N.go('project'); };
    if ($('#share-btn', top)) $('#share-btn', top).onclick = () => shareModal(chat);
    if ($('#chat-more', top)) $('#chat-more', top).onclick = (e) => N.chatMenu(e.currentTarget, chat, { align: 'right' });
    if ($('#temp-btn', top)) $('#temp-btn', top).onclick = () => { N.ui.temp = !N.ui.temp; N.render(); toast(N.ui.temp ? 'Temporary chat on. This chat won\'t be saved.' : 'Temporary chat off'); };
    if ($('#canvas-btn', top)) $('#canvas-btn', top).onclick = () => { if (N.ui.canvasId) N.closeCanvas(); else { const m = [...chat.messages].reverse().find((x) => x.artifactId); m && N.openCanvas(m.artifactId); } };

    if (!chat || !chat.messages.length) {
      const name = N.S.user.name.split(' ')[0];
      const sugg = bot ? (bot.starters || []).map((s) => ({ t: s, d: 'Start with this', i: 'spark' })) : [];
      el.innerHTML = `<div class="empty"><div class="hello">
        ${bot ? `<span class="tile bot-av" style="background:${bot.color}">${esc(N.initials(bot.name))}</span><h1>${esc(bot.name)}</h1><p class="sub">${esc(bot.description)}</p>`
          : project ? `<span class="tile bot-av tint" style="--c:${project.color}">${icon('project', 28)}</span><h1>${esc(project.name)}</h1><p class="sub">New chat in this project. It follows the project instructions and files.</p>`
          : `<span class="hello-mark">${N.ui.temp ? `<span class="tile bot-av" style="background:var(--ink);color:var(--bg)">${icon('incognito', 28)}</span>` : logoMark(46)}</span><h1>${greeting()}, <span class="grad-text">${esc(name)}</span></h1><p class="sub">${N.ui.temp ? 'Temporary chat. Nothing here is saved.' : 'What would you like to work on today?'}</p>`}</div>
        ${composerHTML(bot ? 'Message ' + bot.name : 'Ask Nuvra anything')}
        ${sugg.length ? `<div class="suggest">${sugg.map((s, i) => `<button class="sug" data-s="${i}" ${s.c ? `style="--c:${s.c}"` : ''}><span class="si">${icon(s.i, 17)}</span><span><b>${esc(s.t)}</b><span class="sd">${esc(s.d)}</span></span></button>`).join('')}</div>` : ''}
      </div>`;
      $$('[data-s]', el).forEach((b) => (b.onclick = () => { const s = sugg[+b.dataset.s]; if (s.tool) { N.S.settings.tools[s.tool] = true; N.save(); } N.send(bot ? s.t : s.d); }));
      bindComposer(el);
      return;
    }

    el.innerHTML = `<div class="thread" id="thread"><div class="thread-inner">${chat.messages.map((m, i) => msgHTML(m, chat, i === chat.messages.length - 1)).join('')}</div></div>${composerHTML('Reply to Nuvra')}`;
    const th = $('#thread', el);
    th.scrollTop = th.scrollHeight;
    th.addEventListener('click', (e) => onThreadClick(e, chat));
    N.paintVideoPosters(th);
    bindComposer(el);
  };

  function onThreadClick(e, chat) {
    const cc = e.target.closest('[data-copy-code]');
    if (cc) { const pre = cc.closest('.codeblock').querySelector('pre'); copyText(pre.textContent); return; }
    const oa = e.target.closest('[data-open-art]'); if (oa) { N.openCanvas(oa.dataset.openArt); return; }
    const fu = e.target.closest('[data-follow]'); if (fu) { if (!N.ui.streaming) N.send(fu.dataset.follow); return; }
    const b = e.target.closest('[data-act]'); if (!b) return;
    const mid = b.closest('.msg').dataset.id; const m = chat.messages.find((x) => x.id === mid); if (!m) return;
    const act = b.dataset.act;
    if (act === 'play' || act === 'dlmusic' || act === 'dlvideo') { mediaAction(act, m, b); return; }
    if (act === 'dlimg' && m.image) {
      const nm = N.safeName(m.image.prompt || 'image');
      if (m.image.src) fetch(m.image.src).then((r) => r.blob()).then((bl) => N.download(nm + (/png/.test(bl.type) ? '.png' : '.jpg'), bl)).catch(() => toast('Could not save the image'));
      else N.download(nm + '.svg', m.image.svg, 'image/svg+xml');
      return;
    }
    if (act === 'copy') copyText(m.content);
    else if (act === 'up' || act === 'down') {
      m.feedback = m.feedback === act ? null : act; N.save(); N.render();
      if (m.feedback === 'down') feedbackModal(m); else if (m.feedback) toast('Thanks for the feedback');
    } else if (act === 'regen') {
      if (N.ui.streaming) return;
      chat.messages = chat.messages.filter((x) => x !== m); runAssistant(chat);
    } else if (act === 'share') shareModal(chat);
    else if (act === 'speak') speak(m.content);
    else if (act === 'canvas') {
      const code = (m.content.match(/```([\w+-]*)\n([\s\S]*?)```/) || []);
      const a = { id: uid('a'), title: 'Snippet.' + (code[1] || 'txt'), kind: 'code', lang: code[1] || 'text', content: code[2] || m.content, chatId: chat.id, createdAt: Date.now() };
      N.S.artifacts.unshift(a); m.artifactId = a.id; N.save(); N.openCanvas(a.id);
    } else if (act === 'edit') editUser(chat, m, b.closest('.msg'));
    else if (act === 'branch') {
      const idx = chat.messages.indexOf(m);
      const nc = { ...chat, id: uid('c'), title: chat.title + ' (branch)', createdAt: Date.now(), updatedAt: Date.now(), pinned: false, temp: false, messages: chat.messages.slice(0, idx + 1).map((x) => ({ ...x, id: uid('m') })) };
      N.S.chats.unshift(nc); N.save(); N.openChat(nc.id); toast('Branched into a new chat');
    }
  }
  async function mediaAction(act, m, b) {
    const card = b.closest('.media-card');
    try {
      if (act === 'dlmusic') { b.disabled = true; const buf = await N.renderMusic(m.music); N.download(N.safeName(m.music.title) + '.wav', N.wavBlob(buf)); b.disabled = false; return; }
      if (act === 'dlvideo') {
        b.disabled = true; const lbl = b.innerHTML; b.textContent = 'Recording 0%';
        const out = await N.recordVideo(m.video, (p) => { b.textContent = 'Recording ' + Math.round(p * 100) + '%'; });
        N.download(N.safeName(m.video.title) + '.' + out.ext, out.blob); b.innerHTML = lbl; b.disabled = false; return;
      }
      if (m.music) {
        const au = card.querySelector('audio');
        if (!au.src) { b.innerHTML = '<span class="spin"></span>'; au.src = await N.musicURL(m.music); au.onended = () => { b.innerHTML = icon('play', 20); card.classList.remove('playing'); }; }
        if (au.paused) { document.querySelectorAll('.media-card audio').forEach((x) => x !== au && x.pause()); await au.play(); b.innerHTML = icon('pause', 20); card.classList.add('playing'); }
        else { au.pause(); b.innerHTML = icon('play', 20); card.classList.remove('playing'); }
        return;
      }
      if (m.video) {
        if (card._playing) return;
        card._playing = true; b.hidden = true;
        const cv = card.querySelector('canvas'); const g = cv.getContext('2d');
        let au = null; try { au = new Audio(await N.musicURL(m.video.music)); au.play(); } catch (e) { au = null; }
        const t0 = performance.now();
        const step = () => { const tt = (performance.now() - t0) / 1000; if (!cv.isConnected) { au && au.pause(); return; } N.drawVideoFrame(g, cv.width, cv.height, Math.min(tt, m.video.dur), m.video); if (tt < m.video.dur) requestAnimationFrame(step); else { card._playing = false; b.hidden = false; au && au.pause(); } };
        step();
      }
    } catch (e) { toast(e.message || 'Could not play this'); b.disabled = false; }
  }
  // draw the first frame of each video so the card isn't blank
  N.paintVideoPosters = function (root) {
    (root || document).querySelectorAll('.media-card.video canvas').forEach((cv) => {
      if (cv._painted) return; const id = cv.closest('.msg') && cv.closest('.msg').dataset.id;
      const chat = curChat(); const m = chat && chat.messages.find((x) => x.id === id);
      if (m && m.video) { N.drawVideoFrame(cv.getContext('2d'), cv.width, cv.height, m.video.dur / (m.video.lines.length + 1) * 0.5, m.video); cv._painted = true; }
    });
  };
  function speak(text) {
    try {
      const plain = text.replace(/```[\s\S]*?```/g, ' code block ').replace(/[#*`>|_-]/g, ' ');
      if (!canSpeak()) throw 0;
      if (speechSynthesis.speaking) { speechSynthesis.cancel(); toast('Stopped reading'); return; }
      speechSynthesis.speak(new SpeechSynthesisUtterance(plain.slice(0, 1200)));
      toast('Reading aloud. Tap again to stop.');
    } catch (e) { toast('Read aloud is not available in this browser'); }
  }
  function feedbackModal(m) {
    modal({
      title: 'What went wrong?',
      body: `<div class="chips" id="fb">${['Not accurate', 'Not helpful', 'Too long', 'Too short', 'Unsafe', 'Other'].map((t) => `<button class="chip" aria-pressed="false">${t}</button>`).join('')}</div>
        <label class="field" style="margin-top:14px"><span>More details (optional)</span><textarea class="textarea" id="fbt"></textarea></label>`,
      actions: [{ label: 'Cancel' }, { label: 'Send feedback', kind: 'primary', onClick: (a, el) => { m.feedbackNote = [...el.querySelectorAll('#fb [aria-pressed=true]')].map((x) => x.textContent).join(', ') + ' ' + el.querySelector('#fbt').value; N.save(); toast('Thanks, this helps improve Nuvra'); } }],
      onMount: (el) => el.querySelectorAll('#fb .chip').forEach((c) => (c.onclick = () => c.setAttribute('aria-pressed', c.getAttribute('aria-pressed') !== 'true')))
    });
  }
  function editUser(chat, m, el) {
    if (N.ui.streaming) { toast('Wait for the answer to finish'); return; }
    const stack = el.querySelector('.stack');
    stack.innerHTML = `<div class="edit-box"><textarea class="textarea" aria-label="Edit message">${esc(m.content)}</textarea><div class="row"><button class="btn sm" data-c>Cancel</button><button class="btn primary sm" data-s>Send</button></div></div>`;
    const ta = stack.querySelector('textarea'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
    stack.querySelector('[data-c]').onclick = () => N.render();
    stack.querySelector('[data-s]').onclick = () => {
      const v = ta.value.trim(); if (!v) return;
      const idx = chat.messages.indexOf(m);
      m.content = v; m.edited = true; chat.messages = chat.messages.slice(0, idx + 1);
      N.save(); N.render(); runAssistant(chat);
    };
  }

  /* ---------- canvas ---------- */
  N.openCanvas = function (id) { N.ui.canvasId = id; N.ui.canvasMode = null; N.renderCanvas(); N.renderTopOnly && N.renderTopOnly(); };
  N.closeCanvas = function () { N.ui.canvasId = null; N.renderCanvas(); N.renderTopOnly && N.renderTopOnly(); };
  N.renderCanvas = function () {
    const host = $('#canvas'); if (!host) return;
    const a = N.ui.canvasId && N.artifactById(N.ui.canvasId);
    if (!a) { host.hidden = true; host.innerHTML = ''; return; }
    host.hidden = false;
    const mode = N.ui.canvasMode || (a.kind === 'code' ? 'code' : 'preview');
    const words = a.content.trim().split(/\s+/).filter(Boolean).length;
    host.innerHTML = `<div class="canvas-h">
        <span class="tile" style="width:30px;height:30px;border-radius:8px;background:var(--soft);color:var(--accent)">${icon(a.kind === 'code' ? 'code' : 'file', 16)}</span>
        <input class="ttl" id="cv-title" value="${esc(a.title)}" aria-label="Canvas title">
        ${a.kind === 'doc' ? `<div class="seg"><button aria-pressed="${mode === 'preview'}" data-mode="preview">Preview</button><button aria-pressed="${mode === 'edit'}" data-mode="edit">Edit</button></div>` : `<span class="badge">${esc(a.lang)}</span>`}
        <button class="ib" id="cv-copy" title="Copy" aria-label="Copy">${icon('copy')}</button>
        <button class="ib" id="cv-more" title="More" aria-label="More">${icon('dots')}</button>
        <button class="ib" id="cv-close" title="Close" aria-label="Close canvas">${icon('x')}</button>
      </div>
      <div class="canvas-b">${a.kind === 'code' || mode === 'edit' ? `<textarea class="code" id="cv-text" spellcheck="false" aria-label="Canvas content">${esc(a.content)}</textarea>` : `<div class="doc md">${md(a.content, { noTools: true }).html}</div>`}</div>
      <div class="canvas-f"><span id="cv-stat">${a.kind === 'code' ? a.content.split('\n').length + ' lines' : words + ' words'}</span><span>· Saved on this device</span><span class="grow" style="flex:1"></span>
        <button class="btn ghost sm" id="cv-ask">${icon('spark', 15)}Ask about this</button></div>`;
    $('#cv-close', host).onclick = N.closeCanvas;
    $('#cv-copy', host).onclick = () => copyText(a.content);
    $('#cv-title', host).onchange = (e) => { a.title = e.target.value.trim() || a.title; N.save(); };
    $$('[data-mode]', host).forEach((b) => (b.onclick = () => { N.ui.canvasMode = b.dataset.mode; N.renderCanvas(); }));
    const ta = $('#cv-text', host);
    if (ta) ta.addEventListener('input', () => { a.content = ta.value; a.updatedAt = Date.now(); N.save(); $('#cv-stat', host).textContent = a.kind === 'code' ? a.content.split('\n').length + ' lines' : a.content.trim().split(/\s+/).length + ' words'; });
    if (ta) ta.addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); const s = ta.selectionStart; ta.setRangeText('  ', s, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } });
    $('#cv-more', host).onclick = (e) => menu(e.currentTarget, [
      { label: 'Download', icon: 'download', onClick: () => { const ext = a.kind === 'code' ? ({ javascript: 'js', python: 'py', typescript: 'ts', html: 'html', css: 'css', json: 'json', java: 'java', kotlin: 'kt', bash: 'sh', sql: 'sql' }[a.lang] || (/\.\w+$/.test(a.title) ? '' : a.lang || 'txt')) : 'md'; N.download(/\.\w+$/.test(a.title) ? a.title : N.safeName(a.title) + '.' + ext, a.content, 'text/plain'); } },
      ...(a.kind === 'doc' ? [{ label: 'Download as PDF', icon: 'file', onClick: () => N.printHTML(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(a.title)}</title><style>body{font-family:Inter,Arial,sans-serif;max-width:720px;margin:24px auto;padding:0 18px;line-height:1.6}pre{white-space:pre-wrap;background:#f5f6fa;padding:10px;border-radius:8px}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:6px 10px}.code-h,button{display:none}</style></head><body>${md(a.content, { noTools: true }).html}</body></html>`, a.title) }, { label: 'Download as Word', icon: 'file', onClick: () => N.download(N.safeName(a.title) + '.doc', '\ufeff<html><head><meta charset="utf-8"></head><body>' + md(a.content, { noTools: true }).html + '</body></html>', 'application/msword') }] : []),
      { label: 'Open in Library', icon: 'library', onClick: () => N.go('library') },
      { label: 'Delete', icon: 'trash', danger: true, onClick: async () => { if (await N.confirmBox({ title: 'Delete this canvas?', text: a.title + ' will be removed.', ok: 'Delete', danger: true })) { N.S.artifacts = N.S.artifacts.filter((x) => x !== a); N.S.chats.forEach((c) => c.messages.forEach((m) => { if (m.artifactId === a.id) delete m.artifactId; })); N.save(); N.closeCanvas(); N.render(); } } }
    ], { align: 'right' });
    $('#cv-ask', host).onclick = () => {
      if (a.chatId && N.chatById(a.chatId)) N.ui.chatId = a.chatId;
      N.ui.draft = `About "${a.title}": `; if (innerWidth < 1100) N.ui.canvasId = null; N.go('chat', { keepChat: true });
    };
  };
})(window.N);
