/* Nuvra — AI provider adapter.
   Every provider exposes the same method:
     async *stream({ messages, model, system, tools, attachments, signal })
   and yields events: {type:'status'|'steps'|'text'|'sources'|'image'|'artifact', ...}.
   DemoProvider fakes answers on the device. The real providers are wired the
   same way and only need a server route (keys must never sit in the browser
   in production). Swap with N.getProvider(). */
(function (N) {
  'use strict';
  const { sleep, uid } = N;

  const pick = (arr, seed) => arr[Math.abs(seed) % arr.length];
  const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; };
  const topicOf = (p) => {
    const t = p.replace(/[?!.]+$/, '').replace(/^(please\s+)?(can you|could you|how do i|how to|what is|what are|explain|tell me about|write|give me|make|create|help me)\s+/i, '').trim();
    return t.length > 70 ? t.slice(0, 70) + '…' : t || 'this';
  };
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function detectLang(p) {
    const l = p.toLowerCase();
    if (/python|\bpy\b|django|pandas/.test(l)) return 'python';
    if (/\bsql\b|query|database table/.test(l)) return 'sql';
    if (/\bhtml\b|landing page|web page/.test(l)) return 'html';
    if (/\bcss\b|style sheet/.test(l)) return 'css';
    if (/react|component|jsx/.test(l)) return 'jsx';
    return 'javascript';
  }
  const SNIPPETS = {
    python: "def summarize(numbers):\n    \"\"\"Return count, average and max of a list.\"\"\"\n    if not numbers:\n        return {\"count\": 0, \"avg\": 0, \"max\": None}\n    total = sum(numbers)\n    return {\n        \"count\": len(numbers),\n        \"avg\": round(total / len(numbers), 2),\n        \"max\": max(numbers),\n    }\n\nprint(summarize([4, 8, 15, 16, 23, 42]))",
    sql: "SELECT c.name,\n       COUNT(o.id)   AS orders,\n       SUM(o.total)  AS revenue\nFROM customers c\nJOIN orders o ON o.customer_id = c.id\nWHERE o.created_at >= '2026-01-01'\nGROUP BY c.name\nORDER BY revenue DESC\nLIMIT 10;",
    html: "<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"utf-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n  <title>Launch</title>\n</head>\n<body>\n  <header class=\"hero\">\n    <h1>Plan your day in seconds</h1>\n    <p>One tap planning, offline mode and dark theme.</p>\n    <a class=\"cta\" href=\"#download\">Get the app</a>\n  </header>\n</body>\n</html>",
    css: ".card {\n  display: grid;\n  gap: 12px;\n  padding: 20px;\n  border-radius: 16px;\n  background: white;\n  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.08);\n}\n\n.card:hover {\n  transform: translateY(-2px);\n}",
    jsx: "import { useState } from 'react';\n\nexport default function Counter({ start = 0 }) {\n  const [count, setCount] = useState(start);\n  return (\n    <div className=\"counter\">\n      <button onClick={() => setCount(count - 1)}>-</button>\n      <span>{count}</span>\n      <button onClick={() => setCount(count + 1)}>+</button>\n    </div>\n  );\n}",
    javascript: "async function fetchJSON(url, { retries = 2 } = {}) {\n  for (let attempt = 0; attempt <= retries; attempt++) {\n    try {\n      const res = await fetch(url);\n      if (!res.ok) throw new Error('HTTP ' + res.status);\n      return await res.json();\n    } catch (err) {\n      if (attempt === retries) throw err;\n      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));\n    }\n  }\n}\n\nfetchJSON('/api/items').then(console.log);"
  };
  const FILE_EXT = { python: 'py', sql: 'sql', html: 'html', css: 'css', jsx: 'jsx', javascript: 'js' };

  /* builds the whole demo reply up front, then streams it */
  function compose(prompt, ctx) {
    const p = prompt.trim(); const l = p.toLowerCase(); const seed = hash(p); const topic = topicOf(p);
    const r = { text: '', sources: null, image: null, artifact: null, steps: null, memory: null };
    const pre = [];
    if (ctx.bot) pre.push(`*${ctx.bot.name} here.*`);
    if (ctx.attachments && ctx.attachments.length) pre.push(`I've got your file${ctx.attachments.length > 1 ? 's' : ''}: ${ctx.attachments.map((a) => '**' + a.name + '**').join(', ')}. In this demo I can't read file contents yet, so here's how I'd approach it.`);
    const head = pre.length ? pre.join(' ') + '\n\n' : '';

    if (/^(hi|hello|hey|salam|assalamu|good (morning|evening|afternoon))\b/i.test(p)) {
      r.text = head + `Hello${ctx.userName ? ', ' + ctx.userName.split(' ')[0] : ''}! I'm Nuvra. I can help you write, plan, code, research and create images.\n\nTry asking me to:\n- draft an email or a post\n- explain a topic step by step\n- write or fix some code\n- compare two options in a table`;
      return r;
    }
    if (/^remember\b|remember that/i.test(p)) {
      const fact = p.replace(/^(please\s+)?remember( that)?\s*/i, '').replace(/[.]$/, '');
      r.memory = cap(fact);
      r.text = head + `Got it. I'll remember: **${cap(fact)}**.\n\nYou can see or delete what I remember any time in **Settings → Memory**.`;
      return r;
    }
    if (ctx.tools.image || /\b(draw|image|picture|illustration|logo|poster|wallpaper)\b/.test(l)) {
      r.image = { id: uid('img'), prompt: p, svg: N.genArt(p) };
      r.text = head + `Here's an image for **"${topic}"**.\n\nWant changes? Tell me the style (flat, 3D, watercolor), the colours, or what to add or remove.`;
      return r;
    }
    if (ctx.tools.research) {
      r.steps = ['Planning the research', 'Searching 24 sources', 'Reading and comparing findings', 'Writing the report'];
      r.sources = demoSources(topic, 5);
      r.text = head + `# Research report: ${cap(topic)}\n\n## Summary\n${cap(topic)} is moving fast. Across the sources, three themes stand out: adoption is growing, costs are falling, and quality depends heavily on how it's set up.\n\n## Key findings\n1. **Adoption** — most teams start small with one clear use case, then expand.\n2. **Cost** — prices dropped noticeably over the last year as competition grew.\n3. **Risks** — the common problems are data quality, privacy, and unclear ownership.\n\n## What this means for you\n- Start with one measurable goal.\n- Track results weekly for the first month.\n- Review privacy and data rules before scaling up.\n\n## Open questions\n- Which option fits your budget best?\n- What does success look like in 90 days?\n\n> This is a demo report. With a real model connected, every claim would link to its source.`;
      return r;
    }
    if (ctx.tools.web || /\b(news|latest|today|price of|weather|current|2026)\b/.test(l)) {
      r.sources = demoSources(topic, 4);
      r.text = head + `Here's what I found about **${topic}**:\n\n- The most recent coverage points to steady growth and a few notable launches this month.\n- Experts disagree on timing, but most expect bigger changes next year.\n- Prices and availability vary by region, so check local sources before deciding.\n\n**Bottom line:** it's worth watching, and the sources above have the details.\n\n*Demo search: results and sources are sample data.*`;
      return r;
    }
    if (/\b(compare|vs\.?|versus|difference between|pros and cons)\b/.test(l)) {
      const parts = p.split(/\s+(?:vs\.?|versus|or|and)\s+/i);
      const a = cap((parts[0] || 'Option A').replace(/^(compare|what is the difference between)\s+/i, '').trim().split(' ').slice(-3).join(' ')) || 'Option A';
      const b = cap((parts[1] || 'Option B').replace(/[?.]$/, '').split(/\s+(?:for|in|to|when)\s+/i)[0].trim().split(' ').slice(0, 3).join(' ')) || 'Option B';
      r.text = head + `Here's a side-by-side comparison:\n\n| | ${a} | ${b} |\n|---|---|---|\n| Ease of start | Easy | Medium |\n| Cost | Low | Medium |\n| Flexibility | Medium | High |\n| Community | Large | Growing |\n| Best for | Quick results | Long-term projects |\n\n**My take:** pick **${a}** if you want speed now, and **${b}** if you expect the project to grow.`;
      return r;
    }
    if (/\b(code|function|script|python|javascript|\bjs\b|html|css|react|component|sql|query|bug|error|api|regex|algorithm|program)\b/.test(l)) {
      const lang = detectLang(l);
      const code = SNIPPETS[lang];
      r.artifact = { title: (lang === 'jsx' ? 'Counter' : lang === 'sql' ? 'top-customers' : lang === 'html' ? 'index' : lang === 'css' ? 'card' : lang === 'python' ? 'summarize' : 'fetch-json') + '.' + FILE_EXT[lang], kind: 'code', lang, content: code };
      r.text = head + `Sure. Here's a clean ${lang === 'jsx' ? 'React' : lang.toUpperCase() === 'SQL' ? 'SQL' : cap(lang)} example for **${topic}**:\n\n\`\`\`${lang}\n${code}\n\`\`\`\n\n**What it does**\n- Keeps the logic small and easy to test.\n- Handles the common edge cases.\n- You can paste it straight into your project.\n\nI've also opened it in the canvas so you can edit it.`;
      return r;
    }
    if (/\b(email|letter|post|caption|announcement|essay|story|article|blog|cover letter|message to)\b/.test(l)) {
      const title = cap(topic).slice(0, 48);
      const doc = `# ${title}\n\nHi there,\n\nI wanted to share a quick update about ${topic}. Over the past few weeks we've made real progress, and I'd love your thoughts.\n\n**Highlights**\n- A simpler, faster experience\n- Clear next steps for everyone involved\n- A plan to keep improving every month\n\nThanks for your time. Reply anytime with questions.\n\nBest regards,\n${ctx.userName || 'Your name'}`;
      r.artifact = { title, kind: 'doc', lang: 'markdown', content: doc };
      r.text = head + `I've written a first draft and opened it in the canvas, where you can edit it directly.\n\nWant it more formal, shorter, or in a different tone? Just say so.`;
      return r;
    }
    if (/\b(plan|steps|how to|how do|guide|roadmap|list|ideas|tips|checklist|schedule)\b/.test(l)) {
      r.text = head + `Here's a practical plan for **${topic}**:\n\n### 1. Get clear on the goal\nWrite one sentence that says what "done" looks like.\n\n### 2. Break it down\n- List every task you can think of\n- Group them into 3 to 5 stages\n- Put a rough time on each\n\n### 3. Start small\nPick the one task that unblocks the rest and do it today.\n\n### 4. Review weekly\nCheck what worked, drop what didn't, and adjust the plan.\n\n**Checklist**\n- [x] Goal written down\n- [ ] Tasks grouped into stages\n- [ ] First task scheduled`;
      return r;
    }
    const opener = pick(['Great question.', 'Here is a clear answer.', 'Happy to help with that.', 'Let me break this down.'], seed);
    r.text = head + `${opener} **${cap(topic)}** comes down to a few key ideas:\n\n- **The basics:** start with what it is and why it matters to you.\n- **How it works:** most of the value comes from a small number of core steps.\n- **Common mistakes:** rushing the setup and skipping a quick review at the end.\n\nIn short, focus on the fundamentals first, then add detail as you go. ${ctx.style ? '' : ''}\n\nWould you like an example, a step-by-step guide, or a quick summary table?`;
    return r;
  }

  function demoSources(topic, n) {
    const sites = [['news.example.com', 'Latest update on'], ['research.example.org', 'A closer look at'], ['docs.example.dev', 'Guide to'], ['blog.example.net', 'What experts say about'], ['data.example.io', 'Numbers behind'], ['wiki.example.org', 'Overview of']];
    return sites.slice(0, n).map(([d, t], i) => ({ domain: d, title: `${t} ${topic}`, n: i + 1 }));
  }

  class DemoProvider {
    constructor() { this.id = 'demo'; this.name = 'Demo (on device)'; }
    async *stream({ messages, tools = {}, bot, project, attachments, userName, signal }) {
      const last = [...messages].reverse().find((m) => m.role === 'user');
      const r = compose(last ? last.content : '', { tools, bot, project, attachments, userName });
      const stopped = () => signal && signal.aborted;
      await sleep(450 + Math.random() * 350); if (stopped()) return;
      if (tools.think) { for (const t of ['Thinking…', 'Weighing a few approaches…', 'Checking the answer…']) { yield { type: 'status', text: t }; await sleep(700); if (stopped()) return; } }
      if (r.memory) yield { type: 'memory', text: r.memory };
      if (r.steps) {
        for (let i = 0; i < r.steps.length; i++) { yield { type: 'steps', steps: r.steps, at: i }; await sleep(850); if (stopped()) return; }
        yield { type: 'steps', steps: r.steps, at: r.steps.length };
      } else if (r.sources) { yield { type: 'status', text: 'Searching the web…' }; await sleep(900); if (stopped()) return; }
      else if (r.image) { yield { type: 'status', text: 'Creating image…' }; await sleep(1400); if (stopped()) return; }
      if (r.sources) yield { type: 'sources', items: r.sources };
      if (r.image) yield { type: 'image', image: r.image };
      yield { type: 'status', text: '' };
      const parts = r.text.match(/\S+\s*|\s+/g) || [];
      for (let i = 0; i < parts.length; i += 2) {
        if (stopped()) return;
        yield { type: 'text', delta: parts.slice(i, i + 2).join('') };
        await sleep(14 + Math.random() * 22);
      }
      if (r.artifact) yield { type: 'artifact', artifact: r.artifact };
    }
  }

  /* Real providers: same shape. They call your own server route, which holds
     the API key and forwards to Anthropic / OpenAI / Google. Not active yet. */
  class RemoteProvider {
    constructor(id, name, route) { this.id = id; this.name = name; this.route = route; }
    async *stream() {
      // Example for later:
      // const res = await fetch(this.route, { method: 'POST', body: JSON.stringify({ model, messages, system, tools }), signal });
      // for await (const chunk of readSSE(res.body)) yield { type: 'text', delta: chunk };
      throw new Error(this.name + ' is not connected yet. Answers use the demo provider for now.');
    }
  }

  N.PROVIDERS = {
    demo: new DemoProvider(),
    anthropic: new RemoteProvider('anthropic', 'Anthropic (Claude)', '/api/chat/anthropic'),
    openai: new RemoteProvider('openai', 'OpenAI', '/api/chat/openai'),
    gemini: new RemoteProvider('gemini', 'Google (Gemini)', '/api/chat/gemini')
  };
  N.getProvider = () => N.PROVIDERS.demo; // real providers switch on once the backend exists
  N.titleFrom = (text) => {
    const t = text.replace(/\s+/g, ' ').replace(/[?!.]+$/, '').trim();
    const w = t.split(' ').slice(0, 6).join(' ');
    return cap(w.length > 42 ? w.slice(0, 42) + '…' : w) || 'New chat';
  };
})(window.N);
