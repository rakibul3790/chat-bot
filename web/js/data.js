/* Nuvra — data layer.
   Storage is behind an adapter (load/save/clear). Today: LocalStorageAdapter.
   Later: swap in a FirebaseAdapter or SupabaseAdapter with the same three methods
   and the rest of the app keeps working. */
(function (N) {
  'use strict';
  const { uid, DAY } = N;

  N.MODELS = [
    { id: 'nuvra-swift', name: 'Nuvra Swift', desc: 'Fastest, for everyday questions', tier: 'free', ctx: '128K' },
    { id: 'nuvra-pro', name: 'Nuvra Pro', desc: 'Smart and balanced for most work', tier: 'free', ctx: '200K' },
    { id: 'nuvra-ultra', name: 'Nuvra Ultra', desc: 'Deep reasoning for hard problems', tier: 'pro', ctx: '400K' },
    { id: 'nuvra-vision', name: 'Nuvra Vision', desc: 'Best with images and documents', tier: 'pro', ctx: '200K' }
  ];
  N.TOOLS = [
    { id: 'web', name: 'Web search', icon: 'globe', desc: 'Look up current information with sources' },
    { id: 'image', name: 'Create image', icon: 'image', desc: 'Generate an image from your prompt' },
    { id: 'code', name: 'Run code', icon: 'code', desc: 'Write and run code to analyse data' },
    { id: 'research', name: 'Deep research', icon: 'compass', desc: 'Multi-step research with a full report' },
    { id: 'canvas', name: 'Canvas', icon: 'panel', desc: 'Open long writing and code side by side' },
    { id: 'think', name: 'Think longer', icon: 'bulb', desc: 'Takes more time on harder questions' },
    { id: 'study', name: 'Study mode', icon: 'book', desc: 'Learn step by step with a patient tutor' },
    { id: 'agent', name: 'Agent mode', icon: 'zap', desc: 'Plans the steps and works through them' },
    { id: 'music', name: 'Create music', icon: 'music', desc: 'Make a short track you can play and download' },
    { id: 'video', name: 'Create video', icon: 'video', desc: 'Make a short animated video with music' }
  ];
  N.PLANS = [
    { id: 'free', name: 'Free', price: 0, yearly: 0, desc: 'Get started with everyday help', limit: 50, features: ['Nuvra Swift and Pro', '50 messages a day', 'Web search', 'Projects (up to 3)', 'Standard speed'] },
    { id: 'pro', name: 'Pro', price: 20, yearly: 16, desc: 'More power for daily, focused work', limit: 1500, hot: true, features: ['Everything in Free', 'Nuvra Ultra and Vision', '5x more messages', 'Deep research and image creation', 'Unlimited projects and bots', 'Scheduled tasks'] },
    { id: 'max', name: 'Max', price: 100, yearly: 80, desc: 'The most power for heavy daily use', limit: 10000, features: ['Everything in Pro', '20x more messages than Free', 'Agent mode, music and video', 'Longest answers and deep research', 'First access to new features', 'Priority speed'] },
    { id: 'team', name: 'Team', price: 30, yearly: 25, desc: 'For teams that build together', limit: 5000, perSeat: true, features: ['Everything in Pro', 'Shared projects and bots', 'Admin console and roles', 'Higher limits per seat', 'Data never used for training'] }
  ];
  N.CONNECTOR_CATALOG = [
    { id: 'gdrive', name: 'Google Drive', cat: 'Files', color: '#0e9f6e', desc: 'Search and read your Docs, Sheets and files.' },
    { id: 'gmail', name: 'Gmail', cat: 'Communication', color: '#d93a2b', desc: 'Find mail, summarise threads, draft replies.' },
    { id: 'gcal', name: 'Google Calendar', cat: 'Productivity', color: '#3355ff', desc: 'See your schedule and find free time.' },
    { id: 'github', name: 'GitHub', cat: 'Developer', color: '#24292f', desc: 'Read repos, issues and pull requests.' },
    { id: 'slack', name: 'Slack', cat: 'Communication', color: '#8b5cf6', desc: 'Search channels and summarise discussions.' },
    { id: 'notion', name: 'Notion', cat: 'Productivity', color: '#37352f', desc: 'Read and write pages and databases.' },
    { id: 'dropbox', name: 'Dropbox', cat: 'Files', color: '#0ea5c6', desc: 'Open and search files in your Dropbox.' },
    { id: 'onedrive', name: 'OneDrive', cat: 'Files', color: '#2563eb', desc: 'Work with files stored in OneDrive.' },
    { id: 'jira', name: 'Jira', cat: 'Developer', color: '#1d4ed8', desc: 'Look up issues, sprints and boards.' },
    { id: 'linear', name: 'Linear', cat: 'Developer', color: '#5b5bd6', desc: 'Track issues and project progress.' },
    { id: 'figma', name: 'Figma', cat: 'Design', color: '#f0533a', desc: 'Read frames and comments from designs.' },
    { id: 'stripe', name: 'Stripe', cat: 'Business', color: '#635bff', desc: 'Check payments, customers and revenue.' },
    { id: 'hubspot', name: 'HubSpot', cat: 'Business', color: '#e8590c', desc: 'Look up contacts, deals and pipelines.' },
    { id: 'zoom', name: 'Zoom', cat: 'Communication', color: '#2d8cff', desc: 'Get meeting notes and recordings.' },
    { id: 'trello', name: 'Trello', cat: 'Productivity', color: '#0079bf', desc: 'Read boards, lists and cards.' },
    { id: 'shopify', name: 'Shopify', cat: 'Business', color: '#5e8e3e', desc: 'See orders, products and store stats.' }
  ];

  N.PLUGINS = [
    { id: 'slides', name: 'Slide Maker', cat: 'Create', icon: 'layers', color: '#f0533a', rating: 4.8, installs: '120K', desc: 'Turn any chat or doc into a clean slide deck.' },
    { id: 'sheets', name: 'Sheet Pro', cat: 'Work', icon: 'table', color: '#0f9d6c', rating: 4.7, installs: '98K', desc: 'Build spreadsheets with formulas, charts and pivots.' },
    { id: 'pdf', name: 'PDF Toolkit', cat: 'Work', icon: 'file', color: '#dc3b2f', rating: 4.6, installs: '210K', desc: 'Read, merge, split and summarise PDF files.' },
    { id: 'diagram', name: 'Diagram Studio', cat: 'Create', icon: 'branch', color: '#7c3aed', rating: 4.7, installs: '64K', desc: 'Flowcharts, mind maps and system diagrams from text.' },
    { id: 'translate', name: 'Translator', cat: 'Language', icon: 'languages', color: '#0ea5c6', rating: 4.8, installs: '310K', desc: 'Translate text and files into 90+ languages.' },
    { id: 'seo', name: 'SEO Writer', cat: 'Marketing', icon: 'trend', color: '#e0a106', rating: 4.5, installs: '45K', desc: 'Keyword research, outlines and optimised articles.' },
    { id: 'review', name: 'Code Review', cat: 'Developer', icon: 'terminal', color: '#334155', rating: 4.9, installs: '88K', desc: 'Find bugs and suggest fixes for your code.' },
    { id: 'charts', name: 'Data Charts', cat: 'Work', icon: 'chart', color: '#2563eb', rating: 4.6, installs: '52K', desc: 'Upload a CSV and get beautiful charts.' },
    { id: 'video', name: 'Video Script', cat: 'Marketing', icon: 'video', color: '#db2777', rating: 4.5, installs: '37K', desc: 'Hooks, scripts and shot lists for short videos.' },
    { id: 'resume', name: 'Resume Builder', cat: 'Career', icon: 'user', color: '#0891b2', rating: 4.7, installs: '76K', desc: 'Tailor your resume and cover letter to any job.' },
    { id: 'math', name: 'Math Solver', cat: 'Learning', icon: 'target', color: '#16a34a', rating: 4.8, installs: '140K', desc: 'Step-by-step solutions with graphs.' },
    { id: 'music', name: 'Lyric Lab', cat: 'Create', icon: 'music', color: '#c026d3', rating: 4.4, installs: '22K', desc: 'Write lyrics, chords and song ideas.' }
  ];
  N.SKILLS = [
    { id: 'voice', name: 'Write in my voice', icon: 'feather', color: '#7c3aed', by: 'You', desc: 'Matches your tone and favourite phrases in every draft.' },
    { id: 'slides', name: 'Presentation design', icon: 'layers', color: '#f0533a', by: 'Nuvra', desc: 'Clear decks with one idea per slide and speaker notes.' },
    { id: 'excel', name: 'Spreadsheets', icon: 'table', color: '#0f9d6c', by: 'Nuvra', desc: 'Formulas, clean tables and charts that update.' },
    { id: 'pdf', name: 'Document reading', icon: 'book', color: '#dc3b2f', by: 'Nuvra', desc: 'Reads long PDFs and docs and quotes the right page.' },
    { id: 'brand', name: 'Brand guidelines', icon: 'palette', color: '#e0a106', by: 'You', desc: 'Keeps colours, fonts and words on brand.' },
    { id: 'notes', name: 'Meeting notes', icon: 'list', color: '#2563eb', by: 'Nuvra', desc: 'Turns transcripts into decisions and action items.' },
    { id: 'code', name: 'Code review', icon: 'terminal', color: '#334155', by: 'Nuvra', desc: 'Reviews pull requests with a senior engineer checklist.' },
    { id: 'research', name: 'Research report', icon: 'compass', color: '#0ea5c6', by: 'Nuvra', desc: 'Structured reports with sources and a summary first.' },
    { id: 'social', name: 'Social posts', icon: 'hash', color: '#db2777', by: 'Nuvra', desc: 'Short posts for each network, with hooks and hashtags.' }
  ];
  N.STYLES = [
    { id: 'normal', name: 'Normal', desc: 'Balanced answers for most things' },
    { id: 'concise', name: 'Concise', desc: 'Shorter answers, straight to the point' },
    { id: 'explain', name: 'Explanatory', desc: 'Step by step, with examples' },
    { id: 'formal', name: 'Formal', desc: 'Polished and professional' },
    { id: 'friendly', name: 'Friendly', desc: 'Warm and casual' },
    { id: 'learn', name: 'Learning', desc: 'Teaches with questions, like a tutor' }
  ];

  function seed() {
    const now = Date.now(), m = 60000, h = 3600000;
    const f1 = uid('f'), f2 = uid('f'), p1 = uid('p'), p2 = uid('p'), b1 = uid('b');
    const art1 = uid('a'), art2 = uid('a');
    const msg = (role, content, t, extra = {}) => ({ id: uid('m'), role, content, createdAt: t, model: role === 'assistant' ? 'nuvra-pro' : undefined, ...extra });
    const chat = (title, t, messages, extra = {}) => ({ id: uid('c'), title, createdAt: t - 5 * m, updatedAt: t, pinned: false, folderId: null, projectId: null, botId: null, archived: false, messages, ...extra });
    const codeReply = "Here's a clean way to debounce a search box in JavaScript. It waits until the user stops typing before calling your search.\n\n```javascript\nfunction debounce(fn, wait = 300) {\n  let timer;\n  return (...args) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), wait);\n  };\n}\n\nconst search = debounce((q) => {\n  console.log('Searching for', q);\n}, 400);\n\ninput.addEventListener('input', (e) => search(e.target.value));\n```\n\n**How it works**\n- Every keystroke clears the previous timer.\n- Only the last call within `wait` ms actually runs.\n- 300 to 500 ms feels natural for search.";
    const s = {
      v: 1,
      loggedIn: false,
      user: { name: 'Alex Rivera', email: 'alex@example.com', color: '#3355ff', language: 'English', joined: now - 120 * DAY },
      plan: 'free', cycle: 'monthly', renewsAt: now + 18 * DAY,
      settings: {
        theme: 'system', accent: '#3355ff', fontSize: 16, density: 'comfortable', sendOnEnter: true, showCode: true,
        model: 'nuvra-pro', provider: 'demo', maxTokens: 8192, streaming: true,
        models: { anthropic: {}, openai: {}, gemini: {} },
        apiKeys: { anthropic: '', openai: '', gemini: '' },
        memoryOn: true, refChats: true, historyOn: true, improveModel: false,
        about: 'I build web and mobile apps and design vector art.', style: 'Be clear and practical. Use short paragraphs and examples.',
        tools: { web: false, image: false, code: false, research: false, canvas: true, think: false, study: false, agent: false, music: false, video: false },
        notify: { replies: true, tasks: true, email: false, product: false, security: true },
        twoFA: false, followUps: true, voice: 'Aria', styleId: 'normal'
      },
      folders: [{ id: f1, name: 'Work', open: true }, { id: f2, name: 'Learning', open: false }],
      projects: [
        { id: p1, name: 'Mobile app launch', description: 'Plan, copy and code for the new app release.', instructions: 'Act as a senior product manager. Keep answers short and list next steps.', color: '#3355ff', files: [{ id: uid('pf'), name: 'launch-plan.pdf', size: 482000, type: 'application/pdf' }, { id: uid('pf'), name: 'features.md', size: 12400, type: 'text/markdown' }], createdAt: now - 9 * DAY },
        { id: p2, name: 'Stock design ideas', description: 'Themes and keywords for vector stock uploads.', instructions: 'Suggest trending, commercially safe themes. No brand names.', color: '#0e9f6e', files: [], createdAt: now - 3 * DAY }
      ],
      bots: [
        { id: b1, name: 'Code Mentor', description: 'Explains code step by step and reviews your snippets.', instructions: 'You are a patient senior developer. Explain simply, then show code.', starters: ['Review this function', 'Explain async and await', 'Help me fix a bug'], model: 'nuvra-pro', tools: ['code'], color: '#0e9f6e', mine: true, uses: 214, createdAt: now - 12 * DAY },
        { id: uid('b'), name: 'Copy Studio', description: 'Writes headlines, ads and product copy in your voice.', instructions: 'You are a sharp copywriter. Offer 3 options every time.', starters: ['Write 5 headlines for my app', 'Shorten this paragraph', 'Write an ad for a coffee shop'], model: 'nuvra-pro', tools: [], color: '#f0533a', mine: false, uses: 18400, by: 'Nuvra' },
        { id: uid('b'), name: 'Study Buddy', description: 'Quizzes you, makes notes and explains hard topics.', instructions: 'You are a friendly tutor. Ask one question at a time.', starters: ['Quiz me on photosynthesis', 'Make notes on World War I', 'Explain derivatives simply'], model: 'nuvra-swift', tools: [], color: '#8b5cf6', mine: false, uses: 9200, by: 'Nuvra' },
        { id: uid('b'), name: 'Travel Planner', description: 'Builds day-by-day trips with budgets and tips.', instructions: 'You plan practical trips with times and costs.', starters: ['Plan 3 days in Istanbul', 'Cheap weekend trip ideas', 'Packing list for winter'], model: 'nuvra-pro', tools: ['web'], color: '#0ea5c6', mine: false, uses: 7100, by: 'Nuvra' },
        { id: uid('b'), name: 'Data Analyst', description: 'Cleans data, finds trends and makes charts.', instructions: 'You are a careful data analyst. Show your method.', starters: ['Analyse my sales CSV', 'Which chart fits this data?', 'Explain this SQL query'], model: 'nuvra-ultra', tools: ['code'], color: '#e0a106', mine: false, uses: 5600, by: 'Nuvra' },
        { id: uid('b'), name: 'Fitness Coach', description: 'Simple workouts and habits you can stick to.', instructions: 'You are an encouraging coach. Keep plans realistic.', starters: ['20 minute home workout', 'Build a morning routine', 'Stretching for desk work'], model: 'nuvra-swift', tools: [], color: '#db2777', mine: false, uses: 4300, by: 'Nuvra' }
      ],
      memories: [
        { id: uid('mem'), text: 'Builds web and Android apps and prefers React with Firebase.', createdAt: now - 20 * DAY },
        { id: uid('mem'), text: 'Makes vector art for stock sites and avoids brand names.', createdAt: now - 14 * DAY },
        { id: uid('mem'), text: 'Likes short answers with clear next steps.', createdAt: now - 6 * DAY }
      ],
      connectors: { gdrive: true, github: true, gcal: false },
      plugins: { slides: true, pdf: true, translate: true },
      skills: { voice: true, slides: true, excel: false, pdf: true, brand: false, notes: true, code: false, research: true, social: false },
      customSkills: [],
      customConnectors: [],
      schedules: [
        { id: uid('s'), name: 'Morning news brief', prompt: 'Give me the top 5 tech news stories today in short bullets.', repeat: 'weekdays', time: '08:00', day: 1, date: '', model: 'nuvra-pro', notify: ['app'], on: true, createdAt: now - 6 * DAY, lastRun: now - 13 * h, runs: 5 },
        { id: uid('s'), name: 'Weekly project summary', prompt: 'Summarise what changed in my Mobile app launch project this week.', repeat: 'weekly', time: '17:30', day: 5, date: '', model: 'nuvra-ultra', notify: ['app', 'email'], on: true, createdAt: now - 20 * DAY, lastRun: now - 4 * DAY, runs: 3 },
        { id: uid('s'), name: 'Stock theme ideas', prompt: 'Suggest 10 trending vector stock themes for next month.', repeat: 'monthly', time: '10:00', day: 1, date: '', model: 'nuvra-pro', notify: ['app'], on: false, createdAt: now - 40 * DAY, lastRun: now - 30 * DAY, runs: 1 }
      ],
      artifacts: [
        { id: art1, title: 'debounce.js', kind: 'code', lang: 'javascript', content: codeReply.match(/```javascript\n([\s\S]*?)```/)[1], createdAt: now - 2 * h },
        { id: art2, title: 'Launch announcement', kind: 'doc', lang: 'markdown', content: '# Introducing our new app\n\nToday we are launching a faster, simpler way to manage your day.\n\n## What is new\n- One-tap planning\n- Offline mode\n- Dark theme\n\nDownload it today and tell us what you think.', createdAt: now - DAY - 3 * h }
      ],
      images: [],
      invoices: [
        { id: 'INV-2026-0011', date: now - 42 * DAY, amount: 20, plan: 'Pro', status: 'Paid' },
        { id: 'INV-2026-0010', date: now - 72 * DAY, amount: 20, plan: 'Pro', status: 'Paid' },
        { id: 'INV-2026-0009', date: now - 102 * DAY, amount: 20, plan: 'Pro', status: 'Paid' }
      ],
      billing: { name: 'Alex Rivera', email: 'alex@example.com', country: 'Bangladesh', taxId: '', card: { brand: 'Visa', last4: '4242', exp: '08/28' } },
      usage: { daily: Array.from({ length: 14 }, (_, i) => Math.round(14 + 20 * Math.abs(Math.sin(i * 1.7)) + i * 1.2)), tokens: 184000, storage: 0.42 },
      chats: []
    };
    s.chats = [
      chat('Debounce a search input', now - 2 * h, [
        msg('user', 'How do I debounce a search box in JavaScript?', now - 2 * h - 2 * m),
        msg('assistant', codeReply, now - 2 * h, { artifactId: art1 })
      ], { folderId: f1, pinned: true }),
      chat('Launch announcement draft', now - DAY - 3 * h, [
        msg('user', 'Write a short launch announcement for our new planner app.', now - DAY - 3 * h - m),
        msg('assistant', "I've drafted it in the canvas so you can edit it directly.\n\nIt keeps to three short parts: the hook, what's new, and a clear call to action.", now - DAY - 3 * h, { artifactId: art2 })
      ], { projectId: p1 }),
      chat('React vs Vue for a dashboard', now - 3 * DAY, [
        msg('user', 'Compare React and Vue for an admin dashboard.', now - 3 * DAY - m),
        msg('assistant', "Both are great choices. Here's how they compare for a dashboard:\n\n| | React | Vue |\n|---|---|---|\n| Learning curve | Medium | Gentle |\n| Ecosystem | Huge | Large |\n| Chart libraries | Many | Good |\n| Best for | Big teams, custom UI | Fast delivery, smaller teams |\n\n**My pick:** React if you plan to grow the team or add a mobile app later with React Native.", now - 3 * DAY)
      ], { folderId: f2 }),
      chat('Weekend trip ideas', now - 9 * DAY, [
        msg('user', 'Give me three cheap weekend trip ideas near Dhaka.', now - 9 * DAY - m),
        msg('assistant', "Here are three easy weekend trips:\n\n1. **Sreemangal** — tea gardens, Lawachara forest, about 4 hours by train.\n2. **Sajek Valley** — hills and clouds, best from October to March.\n3. **Kuakata** — a quiet beach where you can see sunrise and sunset.\n\nBook trains early on Thursdays, they fill up fast.", now - 9 * DAY)
      ]),
      chat('Explain async and await', now - 16 * DAY, [
        msg('user', 'Explain async and await simply.', now - 16 * DAY - m),
        msg('assistant', "Think of `await` as **\"pause here until the answer comes back\"**, without freezing the whole app.\n\n- `async` marks a function that can pause.\n- `await` waits for a promise to finish.\n- Other code keeps running while you wait.", now - 16 * DAY)
      ], { botId: b1 })
    ];
    return s;
  }
  N.seed = seed;

  /* ---- storage adapter ---- */
  const KEY = 'nuvra:v1';
  class LocalStorageAdapter {
    load() { try { const r = localStorage.getItem(KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
    save(data) { try { localStorage.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; } }
    clear() { try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  }
  // class FirebaseAdapter { async load() {...} async save(data) {...} async clear() {...} }  // later
  N.storage = new LocalStorageAdapter();

  let loaded = N.storage.load();
  if (!loaded || loaded.v !== 1) loaded = seed();
  // fill keys added in newer builds
  const base = seed();
  for (const k of Object.keys(base)) if (loaded[k] === undefined) loaded[k] = base[k];
  for (const k of Object.keys(base.settings)) if (loaded.settings[k] === undefined) loaded.settings[k] = base.settings[k];
  for (const k of Object.keys(base.settings.tools)) if (loaded.settings.tools[k] === undefined) loaded.settings.tools[k] = false;
  if (loaded.plan === 'enterprise') loaded.plan = 'max';
  if (loaded.settings.maxTokens < 1024) loaded.settings.maxTokens = 8192;
  N.S = loaded;

  let saveT = null;
  N.save = () => { clearTimeout(saveT); saveT = setTimeout(() => { if (!N.storage.save(N.S)) N.toast('Storage is full. Delete some chats or images.'); }, 150); };
  N.resetAll = () => { N.storage.clear(); N.S = seed(); N.S.loggedIn = true; N.save(); };

  /* lookups */
  N.chatById = (id) => N.S.chats.find((c) => c.id === id);
  N.projectById = (id) => N.S.projects.find((p) => p.id === id);
  N.botById = (id) => N.S.bots.find((b) => b.id === id);
  N.artifactById = (id) => N.S.artifacts.find((a) => a.id === id);
  N.modelById = (id) => N.MODELS.find((m) => m.id === id) || N.MODELS[1];
  N.planById = (id) => N.PLANS.find((p) => p.id === id) || N.PLANS[0];
  N.canUse = (model) => model.tier === 'free' || N.S.plan !== 'free';

  /* schedule helpers */
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  N.DAYS = DAYS;
  N.scheduleText = (s) => {
    const t = new Date('2000-01-01T' + (s.time || '09:00')).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    if (s.repeat === 'once') return `Once on ${s.date ? N.fmtDate(new Date(s.date + 'T' + s.time).getTime()) : 'a set date'} at ${t}`;
    if (s.repeat === 'daily') return `Every day at ${t}`;
    if (s.repeat === 'weekdays') return `Every weekday at ${t}`;
    if (s.repeat === 'weekly') return `Every ${DAYS[s.day ?? 1]} at ${t}`;
    if (s.repeat === 'monthly') return `Monthly on day ${s.day || 1} at ${t}`;
    return t;
  };
  N.nextRun = (s) => {
    const [hh, mm] = (s.time || '09:00').split(':').map(Number);
    const now = new Date();
    if (s.repeat === 'once') { const d = new Date((s.date || '') + 'T' + (s.time || '09:00')); return isNaN(d) || d < now ? null : d.getTime(); }
    for (let k = 0; k < 62; k++) {
      const d = new Date(now); d.setDate(now.getDate() + k); d.setHours(hh, mm, 0, 0);
      if (d <= now) continue;
      const wd = d.getDay();
      if (s.repeat === 'daily') return d.getTime();
      if (s.repeat === 'weekdays' && wd > 0 && wd < 6) return d.getTime();
      if (s.repeat === 'weekly' && wd === (s.day ?? 1)) return d.getTime();
      if (s.repeat === 'monthly' && d.getDate() === (s.day || 1)) return d.getTime();
    }
    return null;
  };
})(window.N);
