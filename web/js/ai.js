/* Nuvra — real AI providers, file reading, system prompt, music, video,
   downloads and export. Keys are entered by the user in Settings and stay on
   this device; requests go straight from the device to the provider. */
(function (N) {
  'use strict';
  const { uid, esc } = N;

  /* ================= downloads (browser and Android app) ================= */
  N.download = function (name, data, mime = 'application/octet-stream') {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const bridge = window.NuvraAndroid;
    if (bridge && bridge.saveFile) {
      const r = new FileReader();
      r.onload = () => { try { bridge.saveFile(name, blob.type || mime, String(r.result).split(',')[1] || ''); } catch (e) { N.toast('Could not save ' + name); } };
      r.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 8000);
    N.toast('Saved ' + name);
  };
  const safeName = (t) => (t || 'chat').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'chat';
  N.safeName = safeName;

  /* ================= export a chat ================= */
  function chatHTML(chat, forWord) {
    const rows = chat.messages.filter((m) => !m.pending).map((m) => `<div class="m ${m.role}"><div class="who">${m.role === 'user' ? esc(N.S.user.name) : 'Nuvra'} · ${N.fmtDateTime ? N.fmtDateTime(m.createdAt) : new Date(m.createdAt).toLocaleString()}</div><div class="c">${m.role === 'user' ? esc(m.content).replace(/\n/g, '<br>') : N.md(m.content, { noTools: true }).html}</div></div>`).join('');
    const css = `body{font-family:Inter,Arial,sans-serif;color:#15151f;max-width:760px;margin:24px auto;padding:0 18px;line-height:1.55}h1{font-size:22px;margin:0 0 4px}.sub{color:#666;font-size:12px;margin-bottom:22px}.m{padding:12px 0;border-top:1px solid #e6e6ee}.who{font-size:12px;color:#666;font-weight:600;margin-bottom:6px}.user .c{background:#f2f3f8;border-radius:12px;padding:10px 14px}pre{background:#f5f6fa;border:1px solid #e6e6ee;border-radius:8px;padding:10px;white-space:pre-wrap;font-size:12px}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:6px 10px}.code-h,.cb-h,button{display:none}img,svg{max-width:100%}`;
    const head = forWord ? `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(chat.title)}</title><style>${css}</style></head>` : `<!doctype html><html><head><meta charset="utf-8"><title>${esc(chat.title)}</title><style>${css}</style></head>`;
    return `${head}<body><h1>${esc(chat.title)}</h1><div class="sub">Exported from Nuvra on ${new Date().toLocaleString()}</div>${rows}</body></html>`;
  }
  N.chatHTML = chatHTML;
  N.chatToText = function (chat, fmt) {
    const msgs = chat.messages.filter((m) => !m.pending);
    if (fmt === 'json') return JSON.stringify({ app: 'nuvra', kind: 'chat', v: 1, title: chat.title, createdAt: new Date(chat.createdAt).toISOString(), messages: msgs.map((m) => ({ role: m.role, content: m.content, at: new Date(m.createdAt).toISOString() })) }, null, 2);
    if (fmt === 'txt') return msgs.map((m) => `${m.role === 'user' ? 'You' : 'Nuvra'}:\n${m.content}`).join('\n\n');
    return `# ${chat.title}\n\n` + msgs.map((m) => `**${m.role === 'user' ? 'You' : 'Nuvra'}**\n\n${m.content}`).join('\n\n---\n\n');
  };
  N.exportChat = function (chat, fmt) {
    const base = safeName(chat.title);
    if (fmt === 'md') return N.download(base + '.md', N.chatToText(chat, 'md'), 'text/markdown');
    if (fmt === 'txt') return N.download(base + '.txt', N.chatToText(chat, 'txt'), 'text/plain');
    if (fmt === 'json') return N.download(base + '.nuvra.json', N.chatToText(chat, 'json'), 'application/json');
    if (fmt === 'doc') return N.download(base + '.doc', '﻿' + chatHTML(chat, true), 'application/msword');
    if (fmt === 'pdf') return N.printHTML(chatHTML(chat), base);
  };
  N.printHTML = function (html, title) {
    const bridge = window.NuvraAndroid;
    if (bridge && bridge.printHtml) { try { bridge.printHtml(title || 'Nuvra', html); return; } catch (e) { /* fall through */ } }
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    const d = f.contentDocument; d.open(); d.write(html); d.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { N.toast('Printing is not available here'); } setTimeout(() => f.remove(), 60000); }, 350);
    N.toast('Choose "Save as PDF" in the print window');
  };
  N.importChatFile = function (onDone) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const j = JSON.parse(await f.text());
        if (!j || !Array.isArray(j.messages)) throw new Error('bad');
        const c = { id: uid('c'), title: (j.title || 'Shared chat') + '', createdAt: Date.now(), updatedAt: Date.now(), pinned: false, folderId: null, projectId: null, botId: null, archived: false, messages: j.messages.filter((m) => m && (m.role === 'user' || m.role === 'assistant')).map((m) => ({ id: uid('m'), role: m.role, content: String(m.content || ''), createdAt: Date.parse(m.at) || Date.now() })) };
        N.S.chats.unshift(c); N.save(); N.toast('Chat imported'); onDone ? onDone(c) : N.openChat(c.id);
      } catch (e) { N.toast('That file is not a Nuvra chat'); }
    };
    inp.click();
  };

  /* ================= reading files for the AI ================= */
  N.files = N.files || {}; // attachment id -> { mime, b64, text }
  const TEXT_EXT = /\.(txt|md|markdown|csv|tsv|json|xml|html?|css|js|jsx|ts|tsx|py|java|kt|c|cpp|h|cs|go|rb|php|rs|swift|sql|yaml|yml|ini|log|sh|bat|svg)$/i;
  const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  function shrinkImage(file, max) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file); const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.86).split(',')[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('image')); };
      img.src = url;
    });
  }
  N.readFile = async function (file, id) {
    const rec = { name: file.name, mime: file.type || '' };
    try {
      if (/^image\//.test(rec.mime) && !/svg/.test(rec.mime)) { rec.b64 = await shrinkImage(file, 1568); rec.mime = 'image/jpeg'; }
      else if (rec.mime === 'application/pdf' || /\.pdf$/i.test(file.name)) { if (file.size < 20 * 1048576) { rec.b64 = await toB64(file); rec.mime = 'application/pdf'; } }
      else if (/^text\//.test(rec.mime) || /json|xml|javascript/.test(rec.mime) || TEXT_EXT.test(file.name)) rec.text = (await file.text()).slice(0, 150000);
    } catch (e) { /* unreadable: the AI just sees the name */ }
    N.files[id] = rec;
    return rec;
  };

  /* ================= the system prompt ================= */
  const STYLE_HINT = { concise: 'Keep answers short and direct.', explain: 'Explain step by step with clear examples.', formal: 'Use a polished, professional tone.', friendly: 'Use a warm, casual tone.', learn: 'Teach like a tutor: guide with questions instead of giving everything at once.' };
  N.buildSystem = function (ctx) {
    const s = N.S.settings; const L = [];
    L.push(`You are Nuvra, a helpful, honest and accurate AI assistant. Today is ${new Date().toDateString()}. Reply in the same language the user writes in. Format with Markdown: short paragraphs, lists and tables when they help, and code in fenced blocks with a language tag. If you are not sure about something, say so.`);
    const nick = N.S.user.nick || (N.S.user.name || '').split(' ')[0];
    if (nick) L.push(`The user's name is ${nick}.`);
    if (s.customOn !== false) { if (s.about) L.push('About the user: ' + s.about); if (s.style) L.push('How the user wants answers: ' + s.style); }
    if (STYLE_HINT[s.styleId]) L.push('Style: ' + STYLE_HINT[s.styleId]);
    if (s.memoryOn && !ctx.temp && N.S.memories.length) L.push('Things you remember about the user (use them when relevant):\n' + N.S.memories.slice(0, 30).map((m) => '- ' + m.text).join('\n'));
    if (ctx.project) L.push(`This chat is in the project "${ctx.project.name}". ${ctx.project.instructions ? 'Project instructions: ' + ctx.project.instructions : ''}${ctx.project.files && ctx.project.files.length ? ' Project files: ' + ctx.project.files.map((f) => f.name).join(', ') + '.' : ''}`);
    if (ctx.bot) L.push(`You are acting as the bot "${ctx.bot.name}". ${ctx.bot.instructions || ''}`);
    const skills = [...N.SKILLS, ...(N.S.customSkills || [])].filter((k) => N.S.skills[k.id]);
    if (skills.length) L.push('Skills you have (apply the matching one when a request fits):\n' + skills.map((k) => `- ${k.name}: ${k.instructions || k.desc}`).join('\n'));
    const plugs = N.PLUGINS.filter((p) => N.S.plugins[p.id]);
    if (plugs.length) L.push('Installed plugins. When the user writes @Name, act as that plugin:\n' + plugs.map((p) => `- @${p.name}: ${p.desc}`).join('\n'));
    const conns = N.activeConnectors().filter((c) => !c.mcp);
    if (conns.length) L.push(`Connected apps the user has turned on: ${conns.map((c) => c.name).join(', ')}. You cannot open them directly in this chat, so when a request needs their data, say exactly what to paste or attach.`);
    const t = ctx.tools || {};
    if (t.study) L.push('STUDY MODE: Act as a patient tutor. Find out what the user already knows, explain one idea at a time in simple words, use a small example, then ask one short check question and wait for the answer. Never just dump the full solution to homework; guide the user to it.');
    if (t.research) L.push('DEEP RESEARCH: Search widely, compare sources, and write a structured report: a short summary first, then sections with headings, then key sources.');
    if (t.code) L.push('When a task needs calculation or data work, show the code in a fenced block and explain the result step by step.');
    if (t.canvas) L.push('For long documents or programs, put the whole piece in one fenced block so it can open in the canvas.');
    return L.join('\n\n');
  };
  N.activeConnectors = function () {
    const off = (N.ui && N.ui.connOff) || {};
    const cat = N.CONNECTOR_CATALOG.filter((c) => N.S.connectors[c.id] && !off[c.id]).map((c) => ({ id: c.id, name: c.name }));
    const custom = (N.S.customConnectors || []).filter((c) => N.S.connectors[c.id] !== false && !off[c.id]).map((c) => ({ id: c.id, name: c.name, url: c.url, token: c.token, mcp: /^https:\/\//.test(c.url || '') && N.S.settings.provider === 'anthropic' }));
    return [...cat, ...custom];
  };

  /* ================= history → provider formats ================= */
  function historyOf(ctx) {
    return ctx.messages.filter((m) => !m.pending && (m.content || m.attachments)).slice(-40).map((m) => {
      const files = (m.attachments || []).map((a) => ({ a, f: N.files[a.id] }));
      let text = m.content || '';
      const notes = [];
      files.forEach(({ a, f }) => {
        if (f && f.text != null) text += `\n\n--- File: ${a.name} ---\n${f.text}`;
        else if (!f || (!f.b64)) notes.push(a.name);
      });
      if (notes.length) text += `\n\n(Attached but not readable here: ${notes.join(', ')})`;
      return { role: m.role, text: text || '(empty)', bins: files.filter(({ f }) => f && f.b64).map(({ a, f }) => ({ name: a.name, mime: f.mime, b64: f.b64 })) };
    });
  }
  // Claude needs alternating roles starting with user
  function mergeTurns(h) {
    const out = [];
    h.forEach((m) => { const last = out[out.length - 1]; if (last && last.role === m.role) { last.text += '\n\n' + m.text; last.bins = last.bins.concat(m.bins); } else out.push({ ...m, bins: [...m.bins] }); });
    while (out.length && out[0].role !== 'user') out.shift();
    return out;
  }

  /* ================= SSE reader ================= */
  async function* readSSE(res) {
    const reader = res.body.getReader(); const dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let m;
      while ((m = /\r?\n\r?\n/.exec(buf))) {
        const chunk = buf.slice(0, m.index); buf = buf.slice(m.index + m[0].length);
        let ev = '', data = '';
        chunk.split(/\r?\n/).forEach((l) => { if (l.startsWith('event:')) ev = l.slice(6).trim(); else if (l.startsWith('data:')) data += (data ? '\n' : '') + l.slice(5).replace(/^ /, ''); });
        if (data) yield { ev, data };
      }
    }
  }
  const tryJSON = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
  async function fail(res, name) {
    let msg = '';
    try { const j = await res.json(); msg = (j.error && (j.error.message || j.error.status || j.error)) || j.message || ''; } catch (e) { /* no body */ }
    if (res.status === 401 || res.status === 403) throw new Error(`${name} did not accept the API key. Check it in Settings → Models & API.${msg ? ' (' + msg + ')' : ''}`);
    if (res.status === 429) throw new Error(`${name} says you're sending too many requests or the account is out of credit. Try again in a minute.${msg ? ' (' + msg + ')' : ''}`);
    if (res.status === 404) throw new Error(`${name} could not find that model. Pick another model in Settings → Models & API.${msg ? ' (' + msg + ')' : ''}`);
    throw new Error(`${name} error ${res.status}${msg ? ': ' + msg : ''}`);
  }
  async function call(url, opts, name) {
    let res;
    try { res = await fetch(url, opts); } catch (e) {
      if (opts.signal && opts.signal.aborted) throw e;
      throw new Error(`Could not reach ${name}. Check your internet connection.`);
    }
    if (!res.ok) await fail(res, name);
    return res;
  }
  const domainOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };

  /* ================= providers ================= */
  N.PROVIDER_INFO = {
    anthropic: { name: 'Claude', full: 'Anthropic (Claude)', ph: 'sk-ant-…', main: 'claude-opus-5-5', fast: 'claude-haiku-5-5', keyUrl: 'console.anthropic.com' },
    openai: { name: 'OpenAI', full: 'OpenAI', ph: 'sk-…', main: 'gpt-5', fast: 'gpt-5-mini', image: 'gpt-image-1', keyUrl: 'platform.openai.com' },
    gemini: { name: 'Gemini', full: 'Google (Gemini)', ph: 'AIza…', main: 'gemini-2.5-pro', fast: 'gemini-2.5-flash', image: 'gemini-2.5-flash-image', keyUrl: 'aistudio.google.com' }
  };
  N.providerModel = function (pid, nuvraModel, kind) {
    const s = N.S.settings; const info = N.PROVIDER_INFO[pid]; const mm = (s.models && s.models[pid]) || {};
    if (kind === 'image') return mm.image || info.image;
    return (nuvraModel === 'nuvra-swift' ? mm.fast || info.fast : mm.main || info.main);
  };

  class AnthropicProvider {
    constructor() { this.id = 'anthropic'; this.name = 'Claude'; this.live = true; }
    headers(key) { return { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' }; }
    async list(key) {
      const res = await call('https://api.anthropic.com/v1/models?limit=100', { headers: this.headers(key) }, 'Claude');
      const j = await res.json(); return (j.data || []).map((m) => m.id);
    }
    async *stream(ctx) {
      const s = N.S.settings; const key = s.apiKeys.anthropic;
      const msgs = mergeTurns(ctx.history).map((m) => ({ role: m.role, content: m.role === 'user' ? [...m.bins.map((b) => b.mime === 'application/pdf' ? { type: 'document', source: { type: 'base64', media_type: b.mime, data: b.b64 } } : { type: 'image', source: { type: 'base64', media_type: b.mime, data: b.b64 } }), { type: 'text', text: m.text }] : m.text }));
      const body = { model: ctx.modelId, max_tokens: Math.max(1024, s.maxTokens || 4096), stream: true, system: ctx.system, messages: msgs };
      const tools = []; const betas = [];
      if (ctx.tools.web || ctx.tools.research) tools.push({ type: 'web_search_20260209', name: 'web_search', max_uses: ctx.tools.research ? 8 : 4 });
      const mcp = N.activeConnectors().filter((c) => c.mcp);
      if (mcp.length) {
        const nm = (c) => c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'connector';
        body.mcp_servers = mcp.map((c) => (c.token ? { type: 'url', url: c.url, name: nm(c), authorization_token: c.token } : { type: 'url', url: c.url, name: nm(c) }));
        mcp.forEach((c) => tools.push({ type: 'mcp_toolset', mcp_server_name: nm(c) }));
        betas.push('mcp-client-2025-11-20');
      }
      if (tools.length) body.tools = tools;
      if (ctx.tools.think || ctx.tools.research) { body.thinking = { type: 'adaptive', display: 'summarized' }; body.output_config = { effort: 'high' }; }
      const h = this.headers(key); if (betas.length) h['anthropic-beta'] = betas.join(',');
      const res = await call('https://api.anthropic.com/v1/messages', { method: 'POST', headers: h, body: JSON.stringify(body), signal: ctx.signal }, 'Claude');
      const sources = [];
      for await (const { data } of readSSE(res)) {
        const e = tryJSON(data); if (!e) continue;
        if (e.type === 'content_block_start') {
          const b = e.content_block || {};
          if (b.type === 'thinking') yield { type: 'status', text: 'Thinking…' };
          else if (b.type === 'server_tool_use') yield { type: 'status', text: 'Searching the web…' };
          else if (b.type === 'mcp_tool_use') yield { type: 'status', text: `Using ${b.server_name || 'connector'}…` };
          else if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) {
            b.content.forEach((r) => { if (r.url && !sources.some((x) => x.url === r.url)) sources.push({ url: r.url, title: r.title || r.url, domain: domainOf(r.url), n: sources.length + 1 }); });
            yield { type: 'sources', items: sources.slice(0, 8) };
          } else if (b.type === 'text') yield { type: 'status', text: '' };
        } else if (e.type === 'content_block_delta') {
          const d = e.delta || {};
          if (d.type === 'text_delta') yield { type: 'text', delta: d.text };
          else if (d.type === 'thinking_delta' && d.thinking) yield { type: 'thinking', delta: d.thinking };
        } else if (e.type === 'message_delta') {
          const r = e.delta && e.delta.stop_reason;
          if (r === 'max_tokens') yield { type: 'text', delta: '\n\n*The answer hit the length limit. Raise "Max answer length" in Settings → Models & API.*' };
          else if (r === 'refusal') yield { type: 'text', delta: '\n\n*Claude declined to answer this request.*' };
          else if (r === 'pause_turn') yield { type: 'text', delta: '\n\n*Paused after a long search. Say "continue" to go on.*' };
        } else if (e.type === 'error') throw new Error('Claude error: ' + ((e.error && e.error.message) || 'unknown'));
      }
    }
  }

  class OpenAIProvider {
    constructor() { this.id = 'openai'; this.name = 'OpenAI'; this.live = true; }
    headers(key) { return { 'content-type': 'application/json', authorization: 'Bearer ' + key }; }
    async list(key) { const res = await call('https://api.openai.com/v1/models', { headers: this.headers(key) }, 'OpenAI'); const j = await res.json(); return (j.data || []).map((m) => m.id).sort(); }
    async *stream(ctx) {
      const s = N.S.settings; const key = s.apiKeys.openai;
      const input = ctx.history.map((m) => m.role === 'user'
        ? { role: 'user', content: [...m.bins.map((b) => b.mime === 'application/pdf' ? { type: 'input_file', filename: b.name, file_data: `data:${b.mime};base64,${b.b64}` } : { type: 'input_image', image_url: `data:${b.mime};base64,${b.b64}` }), { type: 'input_text', text: m.text }] }
        : { role: 'assistant', content: m.text });
      const body = { model: ctx.modelId, instructions: ctx.system, input, stream: true, max_output_tokens: Math.max(1024, s.maxTokens || 4096) };
      if (ctx.tools.web || ctx.tools.research) body.tools = [{ type: 'web_search' }];
      const res = await call('https://api.openai.com/v1/responses', { method: 'POST', headers: this.headers(key), body: JSON.stringify(body), signal: ctx.signal }, 'OpenAI');
      const sources = [];
      for await (const { ev, data } of readSSE(res)) {
        if (data === '[DONE]') break;
        const e = tryJSON(data); if (!e) continue;
        const type = e.type || ev;
        if (type === 'response.output_text.delta') yield { type: 'text', delta: e.delta || '' };
        else if (/web_search_call\.(in_progress|searching)/.test(type)) yield { type: 'status', text: 'Searching the web…' };
        else if (type === 'response.reasoning_summary_text.delta' && e.delta) yield { type: 'thinking', delta: e.delta };
        else if (type === 'response.output_text.annotation.added' && e.annotation && e.annotation.url) {
          const a = e.annotation; if (!sources.some((x) => x.url === a.url)) { sources.push({ url: a.url, title: a.title || a.url, domain: domainOf(a.url), n: sources.length + 1 }); yield { type: 'sources', items: sources.slice(0, 8) }; }
        } else if (type === 'response.content_part.added') yield { type: 'status', text: '' };
        else if (type === 'response.failed' || type === 'error') throw new Error('OpenAI error: ' + ((e.response && e.response.error && e.response.error.message) || (e.error && e.error.message) || e.message || 'unknown'));
        else if (type === 'response.incomplete') yield { type: 'text', delta: '\n\n*The answer hit the length limit.*' };
      }
    }
    async image(prompt, signal) {
      const s = N.S.settings;
      const res = await call('https://api.openai.com/v1/images/generations', { method: 'POST', headers: this.headers(s.apiKeys.openai), body: JSON.stringify({ model: N.providerModel('openai', null, 'image'), prompt, size: '1024x1024', n: 1 }), signal }, 'OpenAI');
      const j = await res.json(); const d = j.data && j.data[0];
      if (d && d.b64_json) return 'data:image/png;base64,' + d.b64_json;
      if (d && d.url) return d.url;
      throw new Error('OpenAI returned no image');
    }
  }

  class GeminiProvider {
    constructor() { this.id = 'gemini'; this.name = 'Gemini'; this.live = true; }
    url(model, method, key) { return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${method}${method === 'streamGenerateContent' ? '?alt=sse&' : '?'}key=${encodeURIComponent(key)}`; }
    async list(key) { const res = await call(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${encodeURIComponent(key)}`, {}, 'Gemini'); const j = await res.json(); return (j.models || []).map((m) => m.name.replace(/^models\//, '')); }
    contents(history) {
      return mergeTurns(history).map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [...m.bins.map((b) => ({ inline_data: { mime_type: b.mime, data: b.b64 } })), { text: m.text }] }));
    }
    async *stream(ctx) {
      const s = N.S.settings; const key = s.apiKeys.gemini;
      const body = { systemInstruction: { parts: [{ text: ctx.system }] }, contents: this.contents(ctx.history), generationConfig: { maxOutputTokens: Math.max(1024, s.maxTokens || 4096) } };
      if (ctx.tools.web || ctx.tools.research) body.tools = [{ google_search: {} }];
      const res = await call(this.url(ctx.modelId, 'streamGenerateContent', key), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ctx.signal }, 'Gemini');
      const sources = [];
      for await (const { data } of readSSE(res)) {
        const e = tryJSON(data); if (!e) continue;
        if (e.error) throw new Error('Gemini error: ' + (e.error.message || 'unknown'));
        if (e.promptFeedback && e.promptFeedback.blockReason) { yield { type: 'text', delta: '*Gemini blocked this request (' + e.promptFeedback.blockReason + ').*' }; return; }
        const c = (e.candidates || [])[0]; if (!c) continue;
        for (const p of (c.content && c.content.parts) || []) {
          if (p.thought && p.text) yield { type: 'thinking', delta: p.text };
          else if (p.text) { yield { type: 'status', text: '' }; yield { type: 'text', delta: p.text }; }
          const inl = p.inlineData || p.inline_data;
          if (inl && /^image\//.test(inl.mimeType || inl.mime_type)) yield { type: 'image', image: { id: uid('img'), prompt: ctx.prompt, src: await N.compressDataURL(`data:${inl.mimeType || inl.mime_type};base64,${inl.data}`) } };
        }
        const g = c.groundingMetadata;
        if (g && Array.isArray(g.groundingChunks)) {
          g.groundingChunks.forEach((k) => { const w = k.web; if (w && w.uri && !sources.some((x) => x.url === w.uri)) sources.push({ url: w.uri, title: w.title || domainOf(w.uri), domain: w.title || domainOf(w.uri), n: sources.length + 1 }); });
          if (sources.length) yield { type: 'sources', items: sources.slice(0, 8) };
        }
        if (c.finishReason === 'MAX_TOKENS') yield { type: 'text', delta: '\n\n*The answer hit the length limit.*' };
        else if (c.finishReason === 'SAFETY') yield { type: 'text', delta: '\n\n*Gemini stopped this answer for safety reasons.*' };
      }
    }
    async image(prompt, signal) {
      const s = N.S.settings;
      const res = await call(this.url(N.providerModel('gemini', null, 'image'), 'generateContent', s.apiKeys.gemini), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseModalities: ['TEXT', 'IMAGE'] } }), signal }, 'Gemini');
      const j = await res.json();
      const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
      const im = parts.map((p) => p.inlineData || p.inline_data).find((x) => x && x.data);
      if (!im) throw new Error('Gemini returned no image');
      return `data:${im.mimeType || im.mime_type};base64,${im.data}`;
    }
  }

  N.LIVE = { anthropic: new AnthropicProvider(), openai: new OpenAIProvider(), gemini: new GeminiProvider() };
  N.isLive = () => { const p = N.S.settings.provider; return !!(N.LIVE[p] && (N.S.settings.apiKeys[p] || '').trim()); };
  N.liveName = () => (N.isLive() ? N.PROVIDER_INFO[N.S.settings.provider].name : 'Demo');

  // keep generated pictures small enough for on-device storage
  N.compressDataURL = function (src, max = 900) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { const s = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); try { res(c.toDataURL('image/jpeg', 0.84)); } catch (e) { res(src); } };
      img.onerror = () => res(src);
      img.src = src;
    });
  };

  /* ================= what the user asked for ================= */
  const wantsMusic = (p, t) => t.music || /\b(make|create|compose|generate|produce)\b.{0,30}\b(song|music|beat|melody|tune|track|jingle)\b/i.test(p);
  const wantsVideo = (p, t) => t.video || /\b(make|create|generate|produce)\b.{0,30}\b(video|animation|clip|reel)\b/i.test(p);
  const wantsImage = (p, t) => t.image || /\b(draw|generate an image|create an image|make an image|picture of|illustration of)\b/i.test(p);
  N.mediaIntent = (p, t) => (wantsVideo(p, t) ? 'video' : wantsMusic(p, t) ? 'music' : wantsImage(p, t) ? 'image' : '');

  /* ================= the live run (used for every real provider) ================= */
  N.runLive = async function* (ctx) {
    const pid = N.S.settings.provider; const prov = N.LIVE[pid];
    const prompt = ctx.prompt;
    const t = ctx.tools;
    ctx.history = historyOf(ctx);
    ctx.system = N.buildSystem(ctx);
    ctx.modelId = N.providerModel(pid, ctx.model);
    yield { type: 'model', id: ctx.modelId, provider: prov.name };

    if (/^(please\s+)?remember( that)?\b/i.test(prompt)) {
      const fact = prompt.replace(/^(please\s+)?remember( that)?\s*/i, '').replace(/[.]$/, '').trim();
      if (fact) yield { type: 'memory', text: fact.charAt(0).toUpperCase() + fact.slice(1) };
    }
    const media = N.mediaIntent(prompt, t);
    if (media === 'music') { yield* musicReply(prompt, ctx, prov); return; }
    if (media === 'video') { yield* videoReply(prompt, ctx, prov); return; }
    if (media === 'image') {
      yield { type: 'status', text: 'Creating image…' };
      if (prov.image) {
        try { const src = await N.compressDataURL(await prov.image(prompt, ctx.signal)); yield { type: 'image', image: { id: uid('img'), prompt, src } }; yield { type: 'status', text: '' }; }
        catch (e) { if (ctx.signal.aborted) return; yield { type: 'image', image: { id: uid('img'), prompt, svg: N.genArt(prompt) } }; yield { type: 'text', delta: `*${prov.name} could not make the image (${e.message}). Here is a quick sketch made on your device instead.*\n\n` }; }
      } else {
        yield { type: 'image', image: { id: uid('img'), prompt, svg: N.genArt(prompt) } };
        yield { type: 'text', delta: `*${prov.name} does not create pictures, so this one was drawn on your device. For AI pictures, add an OpenAI or Gemini key.*\n\n` };
      }
      ctx.system += '\n\nAn image for this request was already created and is shown above your reply. In two or three sentences, describe what it shows and offer changes. Do not say you cannot create images.';
    }
    if (t.agent) { yield* agentRun(ctx, prov); return; }
    yield* prov.stream(ctx);
  };

  async function collect(prov, ctx) {
    let out = '';
    for await (const ev of prov.stream(ctx)) if (ev.type === 'text') out += ev.delta;
    return out;
  }
  async function* agentRun(ctx, prov) {
    yield { type: 'status', text: 'Planning the steps…' };
    let steps = [];
    try {
      const plan = await collect(prov, { ...ctx, tools: {}, system: 'You plan tasks for an AI agent. Reply with 3 to 5 steps, one per line, each under 9 words, no numbers, no extra text.', history: [{ role: 'user', text: 'Task: ' + ctx.prompt, bins: [] }] });
      steps = plan.split('\n').map((x) => x.replace(/^[\s\-*\d.)]+/, '').replace(/[*#]/g, '').trim()).filter(Boolean).slice(0, 5);
    } catch (e) { if (ctx.signal.aborted) return; throw e; }
    if (steps.length < 2) steps = ['Understand the task', 'Do the work', 'Check and summarise'];
    yield { type: 'status', text: '' };
    yield { type: 'steps', steps, at: 0 };
    const sys = ctx.system + `\n\nAGENT MODE: Work through this plan in order. Start each step with a heading "### Step N: <step>" and do the actual work for it (write the text, code, numbers or decisions). End with "### Result" and a short summary.\nPlan:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`;
    let text = ''; let at = 0;
    for await (const ev of prov.stream({ ...ctx, system: sys })) {
      if (ev.type === 'text') {
        text += ev.delta;
        const n = (text.match(/^###\s*Step\s*\d+/gim) || []).length;
        const done = /^###\s*Result/im.test(text) ? steps.length : Math.max(0, n - 1);
        if (done !== at) { at = done; yield { type: 'steps', steps, at }; }
      }
      yield ev;
    }
    yield { type: 'steps', steps, at: steps.length };
  }

  /* ================= music: a real track made on the device ================= */
  const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const hashStr = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  N.musicParams = function (prompt) {
    const l = prompt.toLowerCase(); const seed = hashStr(prompt); const r = rng(seed);
    let mood = 'chill';
    if (/sad|melanchol|rain|lonely|emotional/.test(l)) mood = 'sad';
    else if (/happy|upbeat|dance|party|energetic|pop|fun/.test(l)) mood = 'upbeat';
    else if (/epic|cinematic|trailer|battle|hero/.test(l)) mood = 'epic';
    else if (/calm|relax|sleep|ambient|meditat|peace|lofi|lo-fi|study/.test(l)) mood = 'calm';
    const cfg = { calm: [70, 0], chill: [88, 0], sad: [76, 1], upbeat: [118, 0], epic: [96, 1] }[mood];
    const minor = cfg[1] ? true : /minor|dark/.test(l) ? true : /major|bright/.test(l) ? false : r() < 0.4;
    const root = Math.floor(r() * 12);
    const bm = l.match(/(\d{2,3})\s*bpm/); const sm = l.match(/(\d{1,2})\s*(sec|second|s\b)/);
    return { seed, mood, bpm: bm ? Math.min(180, Math.max(50, +bm[1])) : cfg[0] + Math.floor(r() * 10), minor, root, key: NOTES[root] + (minor ? ' minor' : ' major'), dur: sm ? Math.min(45, Math.max(6, +sm[1])) : 24 };
  };
  const bufCache = {};
  N.renderMusic = async function (p) {
    const k = JSON.stringify(p); if (bufCache[k]) return bufCache[k];
    const SR = 44100; const len = Math.ceil(SR * p.dur);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) throw new Error('This device cannot make audio');
    const ac = new OAC(2, len, SR); const r = rng(p.seed);
    const master = ac.createGain(); master.gain.value = 0.8; master.connect(ac.destination);
    const comp = ac.createDynamicsCompressor(); comp.connect(master);
    const verb = ac.createConvolver(); const ir = ac.createBuffer(2, SR * 2, SR);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (r() * 2 - 1) * Math.pow(1 - i / d.length, 3); }
    verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = p.mood === 'upbeat' ? 0.15 : 0.32; verb.connect(wet); wet.connect(comp);
    const bus = (g) => { const n = ac.createGain(); n.gain.value = g; n.connect(comp); n.connect(verb); return n; };
    const scale = p.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
    const prog = p.minor ? [[0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 4]] : [[0, 4, 5, 3], [0, 5, 3, 4], [0, 3, 4, 4]];
    const chords = prog[Math.floor(r() * prog.length)];
    const freq = (deg, oct) => { const n = scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7); return 440 * Math.pow(2, (p.root + n + (oct - 4) * 12 - 9) / 12); };
    const beat = 60 / p.bpm; const bar = beat * 4;
    const tone = (type, f, t0, d, g, out, cutoff) => {
      const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
      const e = ac.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(g, t0 + Math.min(0.04, d / 4)); e.gain.setTargetAtTime(0, t0 + d * 0.7, d * 0.25 + 0.02);
      let node = o; if (cutoff) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = cutoff; o.connect(f2); node = f2; }
      node.connect(e); e.connect(out); o.start(t0); o.stop(t0 + d + 0.6);
    };
    const noise = ac.createBuffer(1, SR, SR); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1; }
    const hit = (t0, kind, out) => {
      if (kind === 'kick') { const o = ac.createOscillator(); const e = ac.createGain(); o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.16); e.gain.setValueAtTime(0.9, t0); e.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32); o.connect(e); e.connect(out); o.start(t0); o.stop(t0 + 0.35); return; }
      const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); const e = ac.createGain();
      f.type = kind === 'hat' ? 'highpass' : 'bandpass'; f.frequency.value = kind === 'hat' ? 7000 : 1800;
      const d = kind === 'hat' ? 0.05 : 0.18; e.gain.setValueAtTime(kind === 'hat' ? 0.22 : 0.45, t0); e.gain.exponentialRampToValueAtTime(0.001, t0 + d);
      s.connect(f); f.connect(e); e.connect(out); s.start(t0); s.stop(t0 + d + 0.02);
    };
    const pads = bus(p.mood === 'epic' ? 0.16 : 0.11), bass = bus(0.28), lead = bus(0.12), drums = ac.createGain(); drums.gain.value = p.mood === 'calm' ? 0 : p.mood === 'chill' || p.mood === 'sad' ? 0.5 : 0.8; drums.connect(comp);
    const bars = Math.ceil(p.dur / bar);
    let deg = 7 + Math.floor(r() * 3);
    for (let b = 0; b < bars; b++) {
      const t0 = b * bar; const c = chords[b % 4];
      [0, 2, 4].forEach((iv) => tone(p.mood === 'epic' ? 'sawtooth' : 'triangle', freq(c + iv, 4), t0, bar, 0.22, pads, p.mood === 'epic' ? 1600 : 1200));
      tone('sine', freq(c, 2), t0, bar * 0.5, 0.7, bass); tone('sine', freq(c, 2), t0 + bar * 0.5, bar * 0.5, 0.6, bass);
      for (let s = 0; s < 8; s++) {
        const ts = t0 + s * beat / 2;
        if (b > 0 || p.mood !== 'epic') {
          if (r() < (p.mood === 'upbeat' ? 0.75 : 0.5)) { deg += Math.floor(r() * 5) - 2; deg = Math.max(4, Math.min(12, deg)); if (s % 2 === 0 && r() < 0.5) deg = c + 7; tone(p.mood === 'upbeat' ? 'square' : 'triangle', freq(deg, 4), ts, beat / 2 * (r() < 0.3 ? 2 : 1), 0.35, lead, 2600); }
        }
        if (s % 4 === 0) hit(ts, 'kick', drums);
        if (s % 4 === 2 && p.mood !== 'calm') hit(ts, 'snare', drums);
        if (p.mood === 'upbeat' || p.mood === 'chill') hit(ts, 'hat', drums);
      }
    }
    master.gain.setValueAtTime(0.8, Math.max(0, p.dur - 2)); master.gain.linearRampToValueAtTime(0, p.dur);
    const buf = await ac.startRendering();
    bufCache[k] = buf; return buf;
  };
  N.wavBlob = function (buf) {
    const ch = buf.numberOfChannels, sr = buf.sampleRate, n = buf.length;
    const dv = new DataView(new ArrayBuffer(44 + n * ch * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + n * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * ch * 2, true); dv.setUint16(32, ch * 2, true); dv.setUint16(34, 16, true); w(36, 'data'); dv.setUint32(40, n * ch * 2, true);
    const data = []; for (let c = 0; c < ch; c++) data.push(buf.getChannelData(c));
    let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, data[c][i])); dv.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
    return new Blob([dv], { type: 'audio/wav' });
  };
  const urlCache = {};
  N.musicURL = async function (p) { const k = JSON.stringify(p); if (!urlCache[k]) urlCache[k] = URL.createObjectURL(N.wavBlob(await N.renderMusic(p))); return urlCache[k]; };

  const titleOf = (prompt) => { const t = prompt.replace(/^(please\s+)?(make|create|compose|generate|produce)\s+(me\s+)?(a|an|some)?\s*/i, '').replace(/[?.!]+$/, '').trim(); return (t.charAt(0).toUpperCase() + t.slice(1)).slice(0, 60) || 'Untitled'; };
  async function* musicReply(prompt, ctx, prov) {
    const p = N.musicParams(prompt);
    yield { type: 'status', text: 'Composing your track…' };
    const music = { id: uid('mu'), title: titleOf(prompt), prompt, ...p };
    yield { type: 'music', music };
    yield { type: 'status', text: '' };
    let intro = `Here's a ${p.dur}-second **${p.mood}** track in **${p.key}** at **${p.bpm} BPM**, made on your device. Press play to listen, or download it as a WAV file.`;
    if (prov) {
      try { const extra = await collect(prov, { ...ctx, tools: {}, system: ctx.system + '\n\nA short instrumental track was just generated on the device for this request (' + `${p.mood}, ${p.key}, ${p.bpm} BPM` + '). In 2 to 3 sentences, describe the vibe and suggest how to use it. If the user asked for lyrics, write short lyrics too. Do not say you cannot make music.' }); if (extra.trim()) intro = extra.trim() + `\n\n*${p.key} · ${p.bpm} BPM · ${p.dur}s*`; }
      catch (e) { if (ctx.signal.aborted) return; }
    }
    yield { type: 'text', delta: intro + '\n\nWant it faster, sadder, longer or in another key? Just say so.' };
  }
  async function* videoReply(prompt, ctx, prov) {
    const p = N.musicParams(prompt);
    yield { type: 'status', text: 'Making your video…' };
    let scenes = null;
    if (prov) {
      try {
        const raw = await collect(prov, { ...ctx, tools: {}, system: 'You write captions for a short animated video. Reply with 4 lines only: a title under 6 words, then 3 short captions under 8 words each. No numbers or quotes.', history: [{ role: 'user', text: prompt, bins: [] }] });
        const ls = raw.split('\n').map((x) => x.replace(/^[\s\-*\d.)"]+|["]+$/g, '').trim()).filter(Boolean);
        if (ls.length >= 2) scenes = { title: ls[0].slice(0, 40), lines: ls.slice(1, 4).map((x) => x.slice(0, 48)) };
      } catch (e) { if (ctx.signal.aborted) return; }
    }
    const title = scenes ? scenes.title : titleOf(prompt);
    const lines = scenes ? scenes.lines : N.videoLines(prompt);
    const video = { id: uid('vd'), title, lines, prompt, seed: p.seed, music: { ...p, dur: 12 }, dur: 12 };
    yield { type: 'video', video };
    yield { type: 'status', text: '' };
    yield { type: 'text', delta: `Here's a 12-second animated video for **"${title}"** with its own soundtrack. Press play to watch, then download it as a video file.\n\nWant different words, colours or music? Tell me what to change.` };
  }
  N.musicReply = musicReply; N.videoReply = videoReply;
  N.videoLines = (prompt) => {
    const words = prompt.replace(/^(please\s+)?(make|create|generate|produce)\s+(me\s+)?(a|an)?\s*(short\s+)?(video|animation|clip|reel)\s*(about|of|for|on)?\s*/i, '').replace(/[?.!]+$/, '').trim();
    const t = words || 'Your story';
    return [t.charAt(0).toUpperCase() + t.slice(1), 'Made with Nuvra', 'Ready to share'].map((x) => x.slice(0, 48));
  };

  /* ================= scheduled tasks run while the app is open ================= */
  N.startScheduler = function () {
    if (N._schedT) return;
    const tick = async () => {
      if (!N.S.loggedIn || N.ui.streaming) return;
      for (const s of N.S.schedules) {
        if (!s.on) continue;
        const key = [s.repeat, s.time, s.day, s.date].join('|');
        if (s.nextKey !== key || !s.nextAt) { s.nextKey = key; s.nextAt = N.nextRun(s) || 0; N.save(); continue; }
        if (Date.now() >= s.nextAt) {
          s.lastRun = Date.now(); s.runs = (s.runs || 0) + 1;
          s.nextAt = s.repeat === 'once' ? 0 : N.nextRun(s) || 0; if (s.repeat === 'once') s.on = false;
          N.save();
          await N.runInBackground(s.prompt, s.name + ' · ' + N.fmtDate(Date.now()), { scheduleId: s.id });
          if (N.S.settings.notify.tasks && window.NuvraAndroid && window.NuvraAndroid.notify) { try { window.NuvraAndroid.notify('Nuvra', s.name + ' is ready'); } catch (e) { /* ignore */ } }
          break;
        }
      }
    };
    N._schedT = setInterval(tick, 30000); setTimeout(tick, 4000);
  };

  /* ================= video: animated canvas + soundtrack ================= */
  N.drawVideoFrame = function (g, W, H, tt, v) {
    if (!g || !v) return;
    const r = rng(v.seed); const hues = [Math.floor(r() * 360)]; hues.push((hues[0] + 40 + r() * 80) % 360, (hues[0] + 180 + r() * 60) % 360);
    const t = tt / v.dur;
    const gr = g.createLinearGradient(0, 0, W, H);
    gr.addColorStop(0, `hsl(${hues[0] + t * 30},70%,${22 + 8 * Math.sin(tt)}%)`); gr.addColorStop(1, `hsl(${hues[1]},75%,45%)`);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 14; i++) {
      const bx = r() * W, by = r() * H, br = (0.04 + r() * 0.12) * W, sp = 0.3 + r();
      g.beginPath(); g.arc(bx + Math.sin(tt * sp + i) * W * 0.06, by + Math.cos(tt * sp * 0.8 + i) * H * 0.08, br, 0, Math.PI * 2);
      g.fillStyle = `hsla(${hues[i % 3]},80%,70%,${0.08 + r() * 0.14})`; g.fill();
    }
    for (let k = 0; k < 3; k++) {
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += W / 40) g.lineTo(x, H * (0.72 + k * 0.08) + Math.sin(x / W * (4 + k) + tt * (0.6 + k * 0.3)) * H * 0.04);
      g.lineTo(W, H); g.closePath(); g.fillStyle = `hsla(${hues[2]},50%,${12 + k * 6}%,${0.55 + k * 0.15})`; g.fill();
    }
    const seg = v.dur / (v.lines.length + 1);
    const idx = Math.min(v.lines.length, Math.floor(tt / seg)); const local = (tt - idx * seg) / seg;
    const alpha = Math.min(1, local * 4, (1 - local) * 4);
    const txt = idx === 0 ? v.title : v.lines[idx - 1];
    g.save(); g.globalAlpha = Math.max(0, alpha); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = H * 0.03;
    const fs = idx === 0 ? H * 0.11 : H * 0.075; g.font = `700 ${fs}px Inter, system-ui, sans-serif`;
    const words = String(txt).split(' '); const rows = []; let cur = '';
    words.forEach((wd) => { const tryL = cur ? cur + ' ' + wd : wd; if (g.measureText(tryL).width > W * 0.82 && cur) { rows.push(cur); cur = wd; } else cur = tryL; }); rows.push(cur);
    rows.forEach((row, i) => g.fillText(row, W / 2, H * 0.44 + (i - (rows.length - 1) / 2) * fs * 1.15 - (1 - Math.min(1, local * 3)) * H * 0.04));
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, H - 4, W, 4); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, H - 4, W * t, 4);
  };
  N.recordVideo = async function (v, onProgress) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) throw new Error('This device cannot record video');
    const W = 1280, H = 720; const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const stream = c.captureStream(30);
    let ac = null, src = null;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; ac = new AC();
      const buf = await N.renderMusic(v.music); const dest = ac.createMediaStreamDestination();
      src = ac.createBufferSource(); src.buffer = buf; src.connect(dest);
      dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
    } catch (e) { src = null; }
    const types = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'];
    const mime = types.find((x) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 4e6 } : undefined);
    const chunks = []; rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((res) => (rec.onstop = res));
    rec.start(250); if (src) src.start();
    const t0 = performance.now();
    await new Promise((res) => {
      const step = () => { const tt = (performance.now() - t0) / 1000; N.drawVideoFrame(g, W, H, Math.min(tt, v.dur), v); onProgress && onProgress(Math.min(1, tt / v.dur)); if (tt < v.dur) requestAnimationFrame(step); else res(); };
      step();
    });
    rec.stop(); await done; if (ac) ac.close();
    const type = (mime || 'video/webm').split(';')[0];
    return { blob: new Blob(chunks, { type }), ext: /mp4/.test(type) ? 'mp4' : 'webm' };
  };
})(window.N);
