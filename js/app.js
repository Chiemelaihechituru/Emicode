(function(){
'use strict';

/* ---------------------------------------------------------
   Storage / progress
   --------------------------------------------------------- */
const STORAGE_KEY = 'codewise:progress:v2';
const DRAFT_KEY = id => 'codewise:draft:' + id;

function loadProgress(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(raw) return JSON.parse(raw);
  }catch(e){}
  return { completed: {} };
}
function saveProgress(p){
  try{ localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); }catch(e){}
}
let progress = loadProgress();

function isComplete(id){ return !!progress.completed[id]; }
function markComplete(id){ progress.completed[id] = true; saveProgress(progress); }

const ALL_LESSONS = CF.LESSONS;
const idIndex = {};
ALL_LESSONS.forEach((l,i)=> idIndex[l.id] = i);

// Current course lessons (filtered). Home/welcome uses empty or special.
let currentCourse = null;
let LESSONS = ALL_LESSONS.filter(l => l.course === 'home' || !l.course);

function setCourse(courseId){
  currentCourse = courseId;
  if(!courseId || courseId === 'home'){
    LESSONS = ALL_LESSONS.filter(l => l.course === 'home' || l.id === 'welcome');
  } else {
    LESSONS = ALL_LESSONS.filter(l => l.course === courseId);
  }
}

function courseLessons(courseId){
  return ALL_LESSONS.filter(l => l.course === courseId);
}

function requirementMet(id){
  const lesson = ALL_LESSONS[idIndex[id]];
  if(!lesson) return true;
  if(!lesson.challenge) return true;
  return isComplete(id);
}

function isUnlocked(index){
  // All lessons unlocked — free navigation within every course
  return true;
}

function firstAvailableId(courseId){
  const list = courseId ? courseLessons(courseId) : LESSONS;
  for(let i=0;i<list.length;i++){
    const l = list[i];
    if(l.challenge && !isComplete(l.id)) return l.id;
  }
  return list.length ? list[list.length-1].id : 'welcome';
}

function firstLessonOf(courseId){
  const list = courseLessons(courseId);
  return list.length ? list[0].id : 'welcome';
}

/* ---------------------------------------------------------
   Toast
   --------------------------------------------------------- */
let toastTimer;
function toast(msg){
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=> el.classList.remove('show'), 2600);
}

/* ---------------------------------------------------------
   Theme
   --------------------------------------------------------- */
function initTheme(){
  const saved = localStorage.getItem('codewise:theme');
  if(saved) document.documentElement.setAttribute('data-theme', saved);
  document.getElementById('themeToggle').addEventListener('click', ()=>{
    const cur = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
    const next = cur === 'light' ? 'dark' : 'light';
    if(next === 'light') document.documentElement.setAttribute('data-theme','light');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('codewise:theme', next);
  });
}

/* ---------------------------------------------------------
   Sidebar
   --------------------------------------------------------- */
function renderSidebar(activeId){
  const list = document.getElementById('sidebarList');
  list.innerHTML = '';

  // Home link
  const homeBtn = document.createElement('button');
  homeBtn.className = 'side-node' + (activeId === 'welcome' ? ' active current' : '');
  homeBtn.innerHTML = '<span class="node-dot">⌂</span><span class="node-label">All courses</span>';
  homeBtn.addEventListener('click', ()=>{
    location.hash = '#/welcome';
    closeSidebarMobile();
  });
  list.appendChild(homeBtn);

  // Course switcher (hamburger menu)
  const courseHead = document.createElement('div');
  courseHead.className = 'side-category';
  courseHead.textContent = 'Courses';
  list.appendChild(courseHead);

  const courseOrder = ['html', 'css', 'js', 'python', 'java', 'sql'];
  const metaAll = CF.COURSE_META || {};
  courseOrder.forEach(cid => {
    const m = metaAll[cid] || { name: cid, num: '' };
    const btn = document.createElement('button');
    const isCurrent = currentCourse === cid;
    btn.className = 'side-node' + (isCurrent ? ' active current' : '');
    btn.innerHTML = `<span class="node-dot">${escapeHtml(m.num || '•')}</span><span class="node-label">${escapeHtml(m.name)}</span>`;
    btn.addEventListener('click', ()=>{
      const first = firstLessonOf(cid);
      location.hash = '#/' + first;
      closeSidebarMobile();
    });
    list.appendChild(btn);
  });

  // Legal / contact shortcuts
  const legalHead = document.createElement('div');
  legalHead.className = 'side-category';
  legalHead.textContent = 'Info';
  list.appendChild(legalHead);
  const legal = [
    { id: 'terms', label: 'Terms & Conditions' },
    { id: 'privacy', label: 'Privacy Policy' },
    { id: 'contact', label: 'Contact Us' }
  ];
  legal.forEach(item => {
    const btn = document.createElement('button');
    btn.className = 'side-node' + (activeId === item.id ? ' active current' : '');
    btn.innerHTML = `<span class="node-dot">·</span><span class="node-label">${escapeHtml(item.label)}</span>`;
    btn.addEventListener('click', ()=>{
      location.hash = '#/' + item.id;
      closeSidebarMobile();
    });
    list.appendChild(btn);
  });

  if(currentCourse && currentCourse !== 'home'){
    const meta = (CF.COURSE_META && CF.COURSE_META[currentCourse]) || { name: currentCourse };
    const catHead = document.createElement('div');
    catHead.className = 'side-category';
    catHead.textContent = meta.name + ' lessons';
    list.appendChild(catHead);
  }

  let lastCat = null;
  LESSONS.forEach((lesson, i)=>{
    if(lesson.id === 'welcome') return;
    if(lesson.category !== lastCat){
      const cat = document.createElement('div');
      cat.className = 'side-category';
      cat.textContent = lesson.category;
      list.appendChild(cat);
      lastCat = lesson.category;
    }
    const unlocked = isUnlocked(i);
    const done = isComplete(lesson.id);
    const btn = document.createElement('button');
    btn.className = 'side-node' + (done ? ' done' : '') + (lesson.id === activeId ? ' active current' : '') + (!unlocked ? ' locked' : '');
    const num = LESSONS[0] && LESSONS[0].id === 'welcome' ? i : i+1;
    btn.innerHTML = `<span class="node-dot">${done ? '✓' : num}</span><span class="node-label">${escapeHtml(lesson.title)}</span>` + (!unlocked ? '<span class="node-lock">🔒</span>' : '');
    btn.disabled = false;
    btn.addEventListener('click', ()=>{
      location.hash = '#/' + lesson.id;
      closeSidebarMobile();
    });
    list.appendChild(btn);
  });

  const resetBtn = document.createElement('button');
  resetBtn.className = 'side-node';
  resetBtn.style.marginTop = '1.2rem';
  resetBtn.style.color = 'var(--muted)';
  resetBtn.innerHTML = '<span class="node-dot">↺</span><span class="node-label">Reset progress</span>';
  resetBtn.addEventListener('click', ()=>{
    if(confirm('Reset all progress? This clears every completed lesson on this device.')){
      progress = { completed: {} };
      saveProgress(progress);
      toast('Progress reset.');
      location.hash = '#/welcome';
      route();
    }
  });
  list.appendChild(resetBtn);

  updateProgressChip();
}

function updateProgressChip(){
  const list = currentCourse && currentCourse !== 'home' ? courseLessons(currentCourse) : ALL_LESSONS.filter(l=>l.challenge);
  const total = list.filter(l=>l.challenge).length;
  const done = list.filter(l=>l.challenge && isComplete(l.id)).length;
  const pct = total ? Math.round((done/total)*100) : 0;
  document.getElementById('progressChipFill').style.width = pct + '%';
  document.getElementById('progressChipLabel').textContent = pct + '%';
}

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

/* Simple VS-Code style syntax highlighter for example blocks */
function highlightCode(source, lang) {
  if (!source) return '';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  let langKey = (lang || 'js').toLowerCase();
  if (langKey === 'javascript') langKey = 'js';
  if (langKey === 'html' || langKey === 'markup') langKey = 'html';

  // ---- HTML highlighter (builds colored tags without re-matching spans) ----
  if (langKey === 'html') {
    const placeholders = [];
    function tokenFor(i){ return '\uE000' + String.fromCharCode(0xE010 + i) + '\uE001'; }
    function protect(html) {
      const token = tokenFor(placeholders.length);
      placeholders.push(html);
      return token;
    }

    let text = source;

    // Comments first
    text = text.replace(/<!--[\s\S]*?-->/g, m =>
      protect('<span class="tok-com">' + esc(m) + '</span>')
    );

    // Full tags
    text = text.replace(/<\/?[a-zA-Z][\w:-]*(?:\s+[^\s>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]*))?)*\s*\/?>/g, (tag) => {
      const isClose = tag.startsWith('</');
      const nameMatch = tag.match(/^<\/?([a-zA-Z][\w:-]*)/);
      const tagName = nameMatch ? nameMatch[1] : '';
      const nameStart = isClose ? 2 : 1;

      let result = '<span class="tok-tag">' + esc(tag.slice(0, nameStart + tagName.length)) + '</span>';
      let rest = tag.slice(nameStart + tagName.length);

      // attr="value" or attr='value' or attr=value
      rest = rest.replace(/([a-zA-Z_:][\w:.-]*)(\s*=\s*)("([^"]*)"|'([^']*)'|([^\s>]*))/g,
        (m, name, eq, fullVal) =>
          '<span class="tok-attr">' + esc(name) + '</span>' + esc(eq) + '<span class="tok-str">' + esc(fullVal) + '</span>'
      );
      // boolean attributes
      rest = rest.replace(/(\s+)([a-zA-Z_:][\w:.-]+)(?=\s|\/|>)/g,
        (m, sp, name) => sp + '<span class="tok-attr">' + esc(name) + '</span>'
      );
      // closing > or />
      rest = rest.replace(/(\s*\/?>)$/, m => '<span class="tok-tag">' + esc(m) + '</span>');

      result += rest;
      return protect(result);
    });

    // Escape remaining text and restore protected pieces
    let html = esc(text);
    for (let i = placeholders.length - 1; i >= 0; i--) {
      html = html.split(tokenFor(i)).join(placeholders[i]);
    }
    return html;
  }

  // ---- Other languages: placeholder technique ----
  const rulesByLang = {
    css: [
      { re: /\/\*[\s\S]*?\*\//g, cls: 'tok-com' },
      { re: /@[a-zA-Z-]+/g, cls: 'tok-kw' },
      { re: /[.#][a-zA-Z_][\w-]*/g, cls: 'tok-tag' },
      { re: /\b[a-zA-Z-]+(?=\s*:)/g, cls: 'tok-attr' },
      { re: /:[a-zA-Z-]+(?:\([^)]*\))?/g, cls: 'tok-kw' },
      { re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, cls: 'tok-str' },
      { re: /\b\d+\.?\d*(?:px|em|rem|%|vh|vw|s|ms|deg|fr)?\b/g, cls: 'tok-num' },
    ],
    js: [
      { re: /\/\/.*$|\/\*[\s\S]*?\*\//gm, cls: 'tok-com' },
      { re: /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, cls: 'tok-str' },
      { re: /\b(?:const|let|var|function|return|if|else|for|while|do|switch|case|break|continue|new|this|class|extends|import|export|from|async|await|try|catch|finally|throw|typeof|instanceof|in|of|true|false|null|undefined|void|delete|yield|default|super|static|get|set)\b/g, cls: 'tok-kw' },
      { re: /\b\d+\.?\d*\b/g, cls: 'tok-num' },
      { re: /\b[A-Z][a-zA-Z0-9_]*\b/g, cls: 'tok-type' },
    ],
    python: [
      { re: /#.*$/gm, cls: 'tok-com' },
      { re: /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, cls: 'tok-str' },
      { re: /\b(?:def|class|return|if|elif|else|for|while|in|not|and|or|is|True|False|None|import|from|as|try|except|finally|raise|with|yield|lambda|pass|break|continue|global|nonlocal|assert|async|await|print|self)\b/g, cls: 'tok-kw' },
      { re: /\b\d+\.?\d*\b/g, cls: 'tok-num' },
    ],
    java: [
      { re: /\/\/.*$|\/\*[\s\S]*?\*\//gm, cls: 'tok-com' },
      { re: /"(?:[^"\\]|\\.)*"/g, cls: 'tok-str' },
      { re: /\b(?:public|private|protected|static|final|void|int|double|float|boolean|char|byte|short|long|String|class|interface|extends|implements|new|return|if|else|for|while|do|switch|case|break|continue|try|catch|finally|throw|throws|import|package|this|super|true|false|null|abstract|enum|instanceof)\b/g, cls: 'tok-kw' },
      { re: /\b\d+\.?\d*[fFdDlL]?\b/g, cls: 'tok-num' },
      { re: /\b[A-Z][a-zA-Z0-9_]*\b/g, cls: 'tok-type' },
    ],
    sql: [
      { re: /--.*$|\/\*[\s\S]*?\*\//gm, cls: 'tok-com' },
      { re: /'(?:[^']|'')*'/g, cls: 'tok-str' },
      { re: /\b(?:SELECT|FROM|WHERE|AND|OR|NOT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|ALTER|DROP|INDEX|VIEW|JOIN|LEFT|RIGHT|INNER|OUTER|ON|GROUP|BY|ORDER|ASC|DESC|LIMIT|OFFSET|AS|DISTINCT|COUNT|SUM|AVG|MIN|MAX|HAVING|UNION|ALL|NULL|PRIMARY|KEY|FOREIGN|REFERENCES|UNIQUE|CHECK|DEFAULT|CONSTRAINT|CASCADE|RESTRICT|IN|BETWEEN|LIKE|IS|EXISTS|CASE|WHEN|THEN|ELSE|END|CAST|COALESCE|IFNULL|INTEGER|TEXT|REAL|BLOB|BOOLEAN|DATE|TIMESTAMP)\b/gi, cls: 'tok-kw' },
      { re: /\b\d+\.?\d*\b/g, cls: 'tok-num' },
    ]
  };

  const list = rulesByLang[langKey] || rulesByLang.js;
  const placeholders = [];
  function tokenFor(i){ return '\uE000' + String.fromCharCode(0xE010 + i) + '\uE001'; }
  function protect(matched, cls) {
    const token = tokenFor(placeholders.length);
    placeholders.push('<span class="' + cls + '">' + esc(matched) + '</span>');
    return token;
  }

  let text = source;
  for (const rule of list) {
    text = text.replace(rule.re, (match) => protect(match, rule.cls));
  }

  let html = esc(text);
  for (let i = placeholders.length - 1; i >= 0; i--) {
    html = html.split(tokenFor(i)).join(placeholders[i]);
  }
  return html;
}



/* ---------------------------------------------------------
   Mobile sidebar toggle
   --------------------------------------------------------- */

function closeSidebarMobile(){
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarScrim').classList.remove('show');
  document.getElementById('menuToggle').setAttribute('aria-expanded','false');
}
function initSidebarToggle(){
  const sidebar = document.getElementById('sidebar');
  const scrim = document.getElementById('sidebarScrim');
  const toggle = document.getElementById('menuToggle');
  toggle.addEventListener('click', ()=>{
    const open = sidebar.classList.toggle('open');
    scrim.classList.toggle('show', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  scrim.addEventListener('click', closeSidebarMobile);
}

/* ---------------------------------------------------------
   Rendering a lesson
   --------------------------------------------------------- */
function renderLesson(lesson, index){
  const content = document.getElementById('content');
  content.innerHTML = '';

  if(lesson.id === 'welcome'){
    content.appendChild(buildWelcome(lesson));
  } else {
    content.appendChild(buildLessonHeader(lesson, index));
    content.appendChild(buildProse(lesson));
    (lesson.examples || []).forEach(ex => content.appendChild(buildExample(ex, lesson)));
    const hasStarter = lesson.starter && Object.keys(lesson.starter).length > 0;
    if(lesson.challenge){
      content.appendChild(buildChallenge(lesson));
    } else if(hasStarter){
      content.appendChild(buildPracticePanel(lesson));
    }
  }

  content.appendChild(buildNavButtons(lesson, index));

  forceScrollTop();
  try{
    content.focus({preventScroll:true});
  }catch(e){
    content.focus();
  }

  // Belt-and-braces: whatever else might be trying to scroll the page
  // after this point (focus-into-view, the address bar collapsing,
  // scroll restoration, a late layout shift) gets overridden by
  // repeatedly re-asserting scrollTop 0 for a short window after every
  // navigation, on both animation frames and real timers.
  requestAnimationFrame(()=>{
    forceScrollTop();
    requestAnimationFrame(forceScrollTop);
  });
  [0, 50, 120, 250, 500, 800].forEach(delay => setTimeout(forceScrollTop, delay));
}

// Forces the window (and every element that might be the "real"
// scrolling element across different browsers) back to scrollTop 0.
function forceScrollTop(){
  try {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  } catch (e) {
    window.scrollTo(0, 0);
  }
  if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  forceStickyRepaint();
}

// Extra safety net: nudge the topbar's own layer to force a repaint in
// its correct stuck position after every SPA navigation.
function forceStickyRepaint(){
  const bar = document.querySelector('.topbar');
  if(!bar) return;
  bar.style.transform = 'translateZ(0) translateY(0.01px)';
  requestAnimationFrame(()=>{
    bar.style.transform = 'translateZ(0)';
  });
}

function buildWelcome(lesson){
  const wrap = document.createElement('div');
  wrap.className = 'hero';
  const totalLessons = ALL_LESSONS.filter(l => l.id !== 'welcome').length;
  const totalChallenges = ALL_LESSONS.filter(l=>l.challenge).length;
  const meta = CF.COURSE_META || {};
  const order = ['html','css','js','python','java','sql'];
  const cards = order.map(key => {
    const m = meta[key] || { name: key, num: '?', desc: '', color: 'var(--accent)' };
    const count = courseLessons(key).length;
    const initials = m.name.slice(0, 2).toUpperCase();
    return `<div class="track-card">
      <div class="track-icon" style="background:${m.color}">${initials}</div>
      <h3>${escapeHtml(m.name)}</h3>
      <p>${escapeHtml(m.desc)}</p>
      <span class="track-meta">${count} lessons</span>
      <button type="button" class="track-card-btn" data-course="${key}">Start Learning</button>
    </div>`;
  }).join('');
  wrap.innerHTML = `
    <span class="hero-badge">⌘ Learn by shipping code</span>
    <h1>Coding training that <span class="accent">makes you build.</span></h1>
    <p class="lead">${lesson.content}</p>
    <div class="hero-stats">
      <div class="hero-stat"><b>${totalLessons}</b><span>Lessons</span></div>
      <div class="hero-stat"><b>${totalChallenges}</b><span>Graded challenges</span></div>
      <div class="hero-stat"><b>6</b><span>Courses</span></div>
    </div>
    <p class="lead" style="margin-bottom:.6rem;font-size:.95rem;">Pick a course to start:</p>
    <div class="track-grid">${cards}</div>
  `;
  wrap.querySelectorAll('[data-course]').forEach(btn => {
    btn.addEventListener('click', () => {
      const c = btn.getAttribute('data-course');
      const first = firstLessonOf(c);
      location.hash = '#/' + first;
    });
  });
  return wrap;
}

function buildLessonHeader(lesson, index){
  const wrap = document.createElement('div');
  const doneBefore = isComplete(lesson.id);
  const total = LESSONS.filter(l => l.id !== 'welcome').length || LESSONS.length;
  const displayNum = (LESSONS[0] && LESSONS[0].id === 'welcome') ? index : index + 1;
  wrap.innerHTML = `
    <p class="lesson-eyebrow">${escapeHtml(lesson.category)} · Lesson ${displayNum} of ${total}</p>
    <h1 class="lesson-title">${escapeHtml(lesson.title)}</h1>
    <p class="lesson-sub">${escapeHtml(lesson.blurb)}</p>
    ${doneBefore ? '<span class="badge-done">✓ Completed</span>' : ''}
  `;
  return wrap;
}

function buildProse(lesson){
  const div = document.createElement('div');
  div.className = 'prose';
  div.innerHTML = lesson.content;

  // Colorize every inline code block that appears inside the teaching text.
  // Always re-run so we never leave behind a previous broken highlight.
  const lang = (lesson && lesson.course) ? lesson.course : (currentCourse || 'js');
  div.querySelectorAll('pre.code-block code').forEach(codeEl => {
    const raw = codeEl.textContent || '';
    codeEl.innerHTML = highlightCode(raw, lang);
  });

  return div;
}



function buildExample(ex, lesson){
  const wrap = document.createElement('div');
  wrap.className = 'panel';
  const pre = document.createElement('pre');
  pre.className = 'code-block';
  const code = document.createElement('code');
  // Colorize like VS Code using the lesson course language
  const lang = (lesson && lesson.course) ? lesson.course : (currentCourse || 'js');
  code.innerHTML = highlightCode(ex.code || '', lang);
  pre.appendChild(code);
  wrap.innerHTML = `<div class="panel-head"><h2>📄 ${escapeHtml(ex.title)}</h2><span class="tag">example</span></div>`;
  const body = document.createElement('div');
  body.className = 'panel-body';
  body.appendChild(pre);
  wrap.appendChild(body);
  return wrap;
}


/* ---------------------------------------------------------
   Practice panel (for languages without live graded runtime yet)
   --------------------------------------------------------- */
function buildPracticePanel(lesson){
  const starter = lesson.starter || {};
  const panels = ['html','css','js','code'].filter(k => starter[k] !== undefined);
  if(!panels.length) return document.createDocumentFragment();

  const draft = loadDraft(lesson.id) || {};
  const wrap = document.createElement('div');
  wrap.className = 'panel';
  wrap.innerHTML = `<div class="panel-head"><h2>⌨️ Practice</h2><span class="tag">editor</span></div>`;
  const body = document.createElement('div');
  body.className = 'panel-body';

  const list = document.createElement('ul');
  list.className = 'checklist';
  list.innerHTML = `<li class="checklist-heading">Your turn</li>
    <li>Read the lesson above, then experiment in the editor.</li>
    <li>Change the starter code, try the patterns from the lesson, and save your notes in comments.</li>
    <li>When you are comfortable, mark the lesson complete to track your progress.</li>`;
  body.appendChild(list);

  const grid = document.createElement('div');
  grid.className = 'editor-grid';

  const editorCol = document.createElement('div');
  const tabs = document.createElement('div');
  tabs.className = 'editor-tabs';
  const editorBox = document.createElement('div');
  editorBox.className = 'code-editor';

  const values = {};
  panels.forEach(p => { values[p] = draft[p] !== undefined ? draft[p] : (starter[p] || ''); });

  const textarea = document.createElement('textarea');
  textarea.spellcheck = false;
  textarea.setAttribute('aria-label', 'Code editor');

  let activePanel = panels[0];
  function labelFor(p){
    if(p === 'html') return 'HTML';
    if(p === 'css') return 'CSS';
    if(p === 'js') return 'JS';
    if(p === 'code'){
      const c = lesson.course || currentCourse || '';
      if(c === 'python') return 'Python';
      if(c === 'java') return 'Java';
      if(c === 'sql') return 'SQL';
      return 'Code';
    }
    return p.toUpperCase();
  }
  panels.forEach(p=>{
    const tab = document.createElement('button');
    tab.className = 'editor-tab' + (p===activePanel ? ' active' : '');
    tab.textContent = labelFor(p);
    tab.addEventListener('click', ()=>{
      values[activePanel] = textarea.value;
      activePanel = p;
      textarea.value = values[p];
      Array.from(tabs.children).forEach(c=>c.classList.remove('active'));
      tab.classList.add('active');
      textarea.focus();
    });
    tabs.appendChild(tab);
  });
  textarea.value = values[activePanel];
  textarea.addEventListener('input', ()=>{
    values[activePanel] = textarea.value;
    saveDraft(lesson.id, values);
  });
  textarea.addEventListener('keydown', (e)=>{
    if(e.key === 'Tab'){
      e.preventDefault();
      const start = textarea.selectionStart, end = textarea.selectionEnd;
      textarea.value = textarea.value.slice(0,start) + '  ' + textarea.value.slice(end);
      textarea.selectionStart = textarea.selectionEnd = start + 2;
    }
  });

  editorBox.appendChild(textarea);
  editorCol.appendChild(tabs);
  editorCol.appendChild(editorBox);

  const note = document.createElement('div');
  note.className = 'preview-wrap';
  const langLabel = labelFor('code');
  note.innerHTML = `<div class="preview-chrome"><span class="preview-url">${langLabel.toLowerCase()} practice</span></div>
    <div style="padding:1.2rem;color:var(--text-dim);font-size:.9rem;line-height:1.5;">
      Live in-browser execution for ${langLabel} is not available yet. Use this panel to write and refine code while you study.
      Copy your snippets into your local IDE, terminal, or database client to run them.
    </div>`;
  grid.appendChild(editorCol);
  grid.appendChild(note);
  body.appendChild(grid);

  const runRow = document.createElement('div');
  runRow.className = 'run-row';
  const markBtn = document.createElement('button');
  markBtn.className = 'btn btn-primary';
  const already = isComplete(lesson.id);
  markBtn.textContent = already ? '✓ Completed' : '✓ Mark as practiced';
  if(already) markBtn.disabled = true;
  markBtn.addEventListener('click', ()=>{
    markComplete(lesson.id);
    markBtn.textContent = '✓ Completed';
    markBtn.disabled = true;
    toast('Lesson marked complete.');
    updateProgressChip();
    renderSidebar(lesson.id);
    updateNavButtons();
  });
  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn btn-ghost btn-sm';
  resetBtn.textContent = 'Reset starter code';
  resetBtn.addEventListener('click', ()=>{
    panels.forEach(p => values[p] = starter[p] || '');
    textarea.value = values[activePanel];
    saveDraft(lesson.id, values);
  });
  runRow.appendChild(markBtn);
  runRow.appendChild(resetBtn);
  body.appendChild(runRow);
  wrap.appendChild(body);
  return wrap;
}

/* ---------------------------------------------------------
   Challenge panel: editors + live preview + grading
   --------------------------------------------------------- */
function buildChallenge(lesson){
  const ch = lesson.challenge;
  const starter = lesson.starter || {};
  const panels = ['html','css','js','code'].filter(k => starter[k] !== undefined);
  const draft = loadDraft(lesson.id) || {};

  const wrap = document.createElement('div');
  wrap.className = 'panel';
  wrap.innerHTML = `<div class="panel-head"><h2>🧪 ${escapeHtml(ch.title)}</h2><span class="tag">challenge</span></div>`;
  const body = document.createElement('div');
  body.className = 'panel-body';

  const list = document.createElement('ul');
  list.className = 'checklist';
  list.innerHTML = `<li class="checklist-heading">Your mission</li>` + ch.instructions.map(i=>`<li>${i}</li>`).join('');
  body.appendChild(list);

  // editor + preview grid
  const grid = document.createElement('div');
  grid.className = 'editor-grid';

  // left: tabs + textarea(s)
  const editorCol = document.createElement('div');
  const tabs = document.createElement('div');
  tabs.className = 'editor-tabs';
  const editorBox = document.createElement('div');
  editorBox.className = 'code-editor';

  const values = {};
  panels.forEach(p => { values[p] = draft[p] !== undefined ? draft[p] : (starter[p] || ''); });

  const textarea = document.createElement('textarea');
  textarea.spellcheck = false;
  textarea.setAttribute('aria-label', 'Code editor');

  let activePanel = panels[0];
  function labelFor(p){
    if(p === 'html') return 'HTML';
    if(p === 'css') return 'CSS';
    if(p === 'js') return 'JS';
    if(p === 'code'){
      const c = lesson.course || currentCourse || '';
      if(c === 'python') return 'Python';
      if(c === 'java') return 'Java';
      if(c === 'sql') return 'SQL';
      return 'Code';
    }
    return p.toUpperCase();
  }
  panels.forEach(p=>{
    const tab = document.createElement('button');
    tab.className = 'editor-tab' + (p===activePanel ? ' active' : '');
    tab.textContent = labelFor(p);
    tab.addEventListener('click', ()=>{
      values[activePanel] = textarea.value;
      activePanel = p;
      textarea.value = values[p];
      Array.from(tabs.children).forEach(c=>c.classList.remove('active'));
      tab.classList.add('active');
      textarea.focus();
    });
    tabs.appendChild(tab);
  });
  textarea.value = values[activePanel];

  let debounceTimer;
  textarea.addEventListener('input', ()=>{
    values[activePanel] = textarea.value;
    saveDraft(lesson.id, values);
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(()=> refreshPreview(false), 350);
  });
  textarea.addEventListener('keydown', (e)=>{
    if(e.key === 'Tab'){
      e.preventDefault();
      const start = textarea.selectionStart, end = textarea.selectionEnd;
      textarea.value = textarea.value.slice(0,start) + '  ' + textarea.value.slice(end);
      textarea.selectionStart = textarea.selectionEnd = start + 2;
    }
  });

  editorBox.appendChild(textarea);
  editorCol.appendChild(tabs);
  editorCol.appendChild(editorBox);

  // right: preview
  const previewCol = document.createElement('div');
  previewCol.className = 'preview-wrap';
  previewCol.innerHTML = `
    <div class="preview-chrome">
      <span class="preview-dot" style="background:#FF6B6B"></span>
      <span class="preview-dot" style="background:#FFB454"></span>
      <span class="preview-dot" style="background:#6EE7A0"></span>
      <span class="preview-url">preview</span>
    </div>
  `;
  const iframe = document.createElement('iframe');
  iframe.className = 'preview-frame';
  iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
  iframe.setAttribute('title', 'Live output preview');
  previewCol.appendChild(iframe);

  grid.appendChild(editorCol);
  if(!(panels.length === 1 && panels[0] === 'code')){
    grid.appendChild(previewCol);
  } else {
    // code-only language practice: show a note instead of empty preview
    const note = document.createElement('div');
    note.className = 'preview-wrap';
    note.innerHTML = '<div class="preview-chrome"><span class="preview-url">practice panel</span></div><div style="padding:1.2rem;color:var(--text-dim);font-size:.9rem;">Live runtime for this language is not available in-browser yet. Use the editor to practice syntax and patterns from the lesson.</div>';
    grid.appendChild(note);
  }
  body.appendChild(grid);

  const consoleOut = document.createElement('div');
  consoleOut.className = 'console-out';
  consoleOut.innerHTML = '<div class="line empty">Console output will appear here…</div>';
  if(panels.includes('js')) body.appendChild(consoleOut);

  // run row
  const runRow = document.createElement('div');
  runRow.className = 'run-row';
  const checkBtn = document.createElement('button');
  checkBtn.className = 'btn btn-primary';
  checkBtn.textContent = '✓ Check My Code';
  const resetBtn = document.createElement('button');
  resetBtn.className = 'btn btn-ghost btn-sm';
  resetBtn.textContent = 'Reset starter code';
  resetBtn.addEventListener('click', ()=>{
    panels.forEach(p => values[p] = starter[p] || '');
    textarea.value = values[activePanel];
    saveDraft(lesson.id, values);
    refreshPreview(false);
  });
  runRow.appendChild(checkBtn);
  runRow.appendChild(resetBtn);
  const hintBox = document.createElement('div');
  hintBox.className = 'hint-box';
  hintBox.innerHTML = `<button type="button">Need a hint?</button>`;
  hintBox.querySelector('button').addEventListener('click', ()=>{
    hintBox.innerHTML = '💡 ' + escapeHtml(ch.hint);
  });
  runRow.appendChild(hintBox);
  body.appendChild(runRow);

  const resultSlot = document.createElement('div');
  body.appendChild(resultSlot);

  wrap.appendChild(body);

  function currentCode(){
    values[activePanel] = textarea.value;
    return {
      html: values.html !== undefined ? values.html : '',
      css: values.css !== undefined ? values.css : '',
      js: values.js !== undefined ? values.js : '',
      code: values.code !== undefined ? values.code : ''
    };
  }

  function buildSrcdoc(code){
    const injected = lesson.challenge.injectJs || '';
    return `<!doctype html><html><head><meta charset="utf-8"><style>${code.css}</style></head><body>${code.html}
<script>
window.__logs=[]; window.__errors=[];
var __origLog = console.log.bind(console);
console.log = function(){
  try{
    window.__logs.push(Array.prototype.slice.call(arguments).map(function(a){
      if(typeof a === 'object') { try{ return JSON.stringify(a); }catch(e){ return String(a); } }
      return String(a);
    }).join(' '));
  }catch(e){}
  __origLog.apply(console, arguments);
};
window.addEventListener('error', function(e){ window.__errors.push(e.message); });
try{
${injected}
}catch(e){ window.__errors.push('setup: ' + e.message); }
try{
${code.js}
}catch(e){ window.__errors.push(e.message); }
<\/script>
</body></html>`;
  }

  function refreshPreview(){
    const code = currentCode();
    iframe.srcdoc = buildSrcdoc(code);
  }

  function renderConsole(logs, errors){
    if(!panels.includes('js')) return;
    consoleOut.innerHTML = '';
    if((!logs || !logs.length) && (!errors || !errors.length)){
      consoleOut.innerHTML = '<div class="line empty">Console output will appear here…</div>';
      return;
    }
    (logs||[]).forEach(l=>{
      const d = document.createElement('div');
      d.className = 'line';
      d.textContent = '› ' + l;
      consoleOut.appendChild(d);
    });
    (errors||[]).forEach(er=>{
      const d = document.createElement('div');
      d.className = 'line';
      d.style.color = 'var(--danger)';
      d.textContent = '⨯ ' + er;
      consoleOut.appendChild(d);
    });
  }

  function runCheck(){
    checkBtn.disabled = true;
    checkBtn.textContent = 'Checking…';
    const code = currentCode();
    saveDraft(lesson.id, values);

    const codeOnly = panels.length === 1 && panels[0] === 'code';
    if(ch.noRun || codeOnly){
      const ctx = { doc:null, win:null, html:code.html, css:code.css, js:code.js, code:code.code||'', logs:[], errors:[], q:()=>null, qa:()=>[], style:()=>'', logIncludes:()=>false };
      finishCheck(ch.validate(ctx));
      return;
    }

    iframe.srcdoc = buildSrcdoc(code);
    const waitMs = ch.waitMs || 150;
    iframe.onload = function(){
      setTimeout(()=>{
        let win, doc;
        try{
          win = iframe.contentWindow;
          doc = iframe.contentDocument;
        }catch(e){
          finishCheck({pass:false, message:'The preview could not be inspected. Try again.'});
          return;
        }
        const logs = (win && win.__logs) || [];
        const errors = (win && win.__errors) || [];
        renderConsole(logs, errors);
        const ctx = {
          doc, win, html: code.html, css: code.css, js: code.js, code: code.code || '',
          logs, errors,
          q: sel => doc.querySelector(sel),
          qa: sel => Array.from(doc.querySelectorAll(sel)),
          style: (el, prop) => el ? win.getComputedStyle(el)[prop] : '',
          logIncludes: txt => logs.some(l => l.indexOf(txt) !== -1)
        };
        let result;
        try{
          result = ch.validate(ctx);
        }catch(e){
          result = {pass:false, message:'Your code caused an error while checking: ' + e.message};
        }
        finishCheck(result);
      }, waitMs);
    };
  }

  function finishCheck(result){
    checkBtn.disabled = false;
    checkBtn.textContent = '✓ Check My Code';
    resultSlot.innerHTML = '';
    const banner = document.createElement('div');
    banner.className = 'result-banner ' + (result.pass ? 'pass' : 'fail');
    banner.innerHTML = `<div>${result.pass ? '✅' : '⚠️'}</div><div><strong>${result.pass ? 'Challenge passed' : 'Not quite yet'}</strong><span class="rb-body">${escapeHtml(result.message)}</span></div>`;
    resultSlot.appendChild(banner);
    if(result.pass && !isComplete(lesson.id)){
      markComplete(lesson.id);
      renderSidebar(lesson.id);
      toast('✓ Lesson complete!');
      updateNavButtons();
    } else if(result.pass){
      updateNavButtons();
    }
    // Always bring the pass/fail card into view. The editor sits above the
    // fold; the result is below the preview and is easy to miss without this.
    scrollResultIntoView(banner);
  }

  function scrollResultIntoView(el){
    requestAnimationFrame(()=>{
      requestAnimationFrame(()=>{
        if(!el) return;
        el.scrollIntoView({behavior:'smooth', block:'center', inline:'nearest'});
      });
    });
  }

  checkBtn.addEventListener('click', runCheck);

  // initial preview render
  setTimeout(()=> refreshPreview(false), 0);

  return wrap;
}

function loadDraft(id){
  try{
    const raw = localStorage.getItem(DRAFT_KEY(id));
    return raw ? JSON.parse(raw) : null;
  }catch(e){ return null; }
}
function saveDraft(id, values){
  try{ localStorage.setItem(DRAFT_KEY(id), JSON.stringify(values)); }catch(e){}
}

/* ---------------------------------------------------------
   Prev / Next navigation
   --------------------------------------------------------- */
let navButtonsRef = null;
function buildNavButtons(lesson, index){
  const wrap = document.createElement('div');
  wrap.className = 'lesson-nav-buttons';
  navButtonsRef = { wrap, lesson, index };

  const prev = LESSONS[index-1];
  const next = LESSONS[index+1];

  if(prev){
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = '← ' + prev.title;
    b.addEventListener('click', ()=> location.hash = '#/' + prev.id);
    wrap.appendChild(b);
  }
  if(next){
    const b = document.createElement('button');
    b.className = 'btn btn-primary';
    b.id = 'nextLessonBtn';
    const canGo = true; // all lessons unlocked
    b.textContent = (lesson.id === 'welcome') ? 'Start with ' + next.title + ' →' : (canGo ? 'Next: ' + next.title + ' →' : '🔒 Pass the challenge to continue');
    b.disabled = !canGo;
    b.addEventListener('click', ()=>{ if(canGo) location.hash = '#/' + next.id; });
    wrap.appendChild(b);
  } else if(lesson.challenge){
    const done = isComplete(lesson.id);
    if(done){
      const b = document.createElement('div');
      b.className = 'badge-done';
      b.style.fontSize = '.95rem';
      b.textContent = '🎉 You\'ve completed this course! Return to All courses to pick another.';
      wrap.appendChild(b);
    }
  }
  return wrap;
}
function updateNavButtons(){
  if(!navButtonsRef) return;
  const { wrap, lesson, index } = navButtonsRef;
  wrap.innerHTML = '';
  wrap.appendChild(buildNavButtons(lesson, index));
}

/* ---------------------------------------------------------
   Static pages: Terms, Privacy, Contact
   --------------------------------------------------------- */
const STATIC_PAGES = new Set(['terms', 'privacy', 'contact']);

function buildStaticPageShell(title, eyebrow){
  const wrap = document.createElement('div');
  wrap.className = 'static-page';
  wrap.innerHTML = `
    <p class="lesson-eyebrow">${escapeHtml(eyebrow)}</p>
    <h1 class="lesson-title">${escapeHtml(title)}</h1>
  `;
  return wrap;
}

function buildTermsPage(){
  const wrap = buildStaticPageShell('Terms & Conditions', 'Legal');
  const prose = document.createElement('div');
  prose.className = 'prose';
  prose.innerHTML = `
    <p>Last updated: August 25, 2026</p>
    <p>Welcome to CodeTerra. By accessing or using this website and application (“Service”), you agree to these Terms &amp; Conditions. If you do not agree, please do not use the Service.</p>
    <h3>1. Use of the Service</h3>
    <p>CodeTerra provides educational coding lessons and practice exercises for personal, non-commercial learning. You may use the Service only for lawful purposes and in a way that does not disrupt other users or the Service itself.</p>
    <h3>2. No account required</h3>
    <p>Progress is stored locally in your browser (for example via localStorage). You are responsible for the device you use. Clearing browser data may erase your progress.</p>
    <h3>3. Educational content</h3>
    <p>Lessons, examples, and challenges are provided for learning. Content is offered “as is” without warranties that it is complete, error-free, or fit for a particular purpose. Always verify code and practices in your own environment before using them in production systems.</p>
    <h3>4. Intellectual property</h3>
    <p>The CodeTerra name, branding, layout, and original lesson materials are protected by applicable intellectual property laws. You may not copy, redistribute, or resell the Service or its materials without prior written permission, except for your own personal study notes derived from the lessons.</p>
    <h3>5. Third-party tools</h3>
    <p>Some features may rely on your local tools (editors, compilers, database clients) or external services. We are not responsible for third-party products or their terms.</p>
    <h3>6. Limitation of liability</h3>
    <p>To the fullest extent permitted by law, CodeTerra and its operators are not liable for any indirect, incidental, or consequential damages arising from your use of the Service, including lost data or progress stored only on your device.</p>
    <h3>7. Changes</h3>
    <p>We may update these Terms from time to time. Continued use of the Service after changes constitutes acceptance of the updated Terms. The “Last updated” date at the top will reflect the latest revision.</p>
    <h3>8. Contact</h3>
    <p>Questions about these Terms: <a href="#/contact">Contact Us</a> or email <a href="mailto:cazmirtech@gmail.com">cazmirtech@gmail.com</a>.</p>
  `;
  wrap.appendChild(prose);
  wrap.appendChild(buildStaticBackLink());
  return wrap;
}

function buildPrivacyPage(){
  const wrap = buildStaticPageShell('Privacy Policy', 'Legal');
  const prose = document.createElement('div');
  prose.className = 'prose';
  prose.innerHTML = `
    <p>Last updated: August 25, 2026</p>
    <p>This Privacy Policy explains how CodeTerra handles information when you use the website and progressive web app.</p>
    <h3>1. Information we store on your device</h3>
    <p>CodeTerra is designed to work primarily in your browser. We store learning progress, code drafts, and theme preference locally (for example in localStorage) so your place in a course can be restored on the same device. This data does not leave your browser unless you clear it or use browser sync features you control.</p>
    <h3>2. Information you send us</h3>
    <p>If you use the Contact form or email us, we receive the details you provide (such as name, email address, and message) so we can respond. We use that information only to handle your inquiry.</p>
    <h3>3. No account database</h3>
    <p>CodeTerra does not require you to create an account. We do not operate a central user profile database for lesson progress.</p>
    <h3>4. Cookies and similar technologies</h3>
    <p>We may use essential storage needed for the app to function (progress, theme, install prompts). We do not use advertising trackers as part of the core learning experience.</p>
    <h3>5. Third-party services</h3>
    <p>Fonts or other assets may be loaded from providers such as Google Fonts when you are online. Contact form delivery may use an email relay so your message can reach us. Those providers process data under their own policies.</p>
    <h3>6. Children</h3>
    <p>The Service is a general educational tool. If you are a parent or guardian and believe a child has sent us personal information, contact us and we will help address the request.</p>
    <h3>7. Your choices</h3>
    <p>You can clear local progress anytime with the “Reset progress” control in the sidebar, or by clearing site data in your browser settings.</p>
    <h3>8. Contact</h3>
    <p>Privacy questions: <a href="#/contact">Contact Us</a> or <a href="mailto:cazmirtech@gmail.com">cazmirtech@gmail.com</a>.</p>
  `;
  wrap.appendChild(prose);
  wrap.appendChild(buildStaticBackLink());
  return wrap;
}

function buildContactPage(){
  const wrap = buildStaticPageShell('Contact Us', 'Support');
  const prose = document.createElement('div');
  prose.className = 'prose';
  prose.innerHTML = `
    <p>Have a question, suggestion, or issue with CodeTerra? Send a message below. We read every note and reply when we can.</p>
    <p>You can also email us directly at <a href="mailto:cazmirtech@gmail.com">cazmirtech@gmail.com</a>.</p>
  `;
  wrap.appendChild(prose);

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `<div class="panel-head"><h2>✉️ Send a message</h2><span class="tag">contact</span></div>`;
  const body = document.createElement('div');
  body.className = 'panel-body';

  const form = document.createElement('form');
  form.className = 'contact-form';
  form.id = 'contactForm';
  form.setAttribute('action', 'https://formsubmit.co/cazmirtech@gmail.com');
  form.setAttribute('method', 'POST');
  form.innerHTML = `
    <input type="hidden" name="_subject" value="CodeTerra contact form">
    <input type="hidden" name="_template" value="table">
    <input type="hidden" name="_captcha" value="false">
    <input type="text" name="_honey" value="" style="display:none" tabindex="-1" autocomplete="off">
    <div class="form-field">
      <label for="contactName">Name</label>
      <input type="text" id="contactName" name="name" required maxlength="120" placeholder="Your name" autocomplete="name">
    </div>
    <div class="form-field">
      <label for="contactEmail">Email</label>
      <input type="email" id="contactEmail" name="email" required maxlength="200" placeholder="you@example.com" autocomplete="email">
    </div>
    <div class="form-field">
      <label for="contactMessage">Message</label>
      <textarea id="contactMessage" name="message" required rows="6" maxlength="5000" placeholder="How can we help?"></textarea>
    </div>
    <div class="form-actions">
      <button type="submit" class="btn btn-primary">Send message →</button>
      <a class="btn btn-ghost btn-sm" href="mailto:cazmirtech@gmail.com">Or open your email app</a>
    </div>
    <p class="form-note">Messages are delivered to <strong>cazmirtech@gmail.com</strong>. By sending, you agree we may use your details only to respond to this inquiry.</p>
  `;

  // Prefer FormSubmit when online; also offer mailto fallback if submit fails
  form.addEventListener('submit', (e) => {
    // Allow normal POST to formsubmit.co (delivers to cazmirtech@gmail.com).
    // If the user is offline, fall back to mailto.
    if(!navigator.onLine){
      e.preventDefault();
      const name = form.name.value.trim();
      const email = form.email.value.trim();
      const message = form.message.value.trim();
      const subject = encodeURIComponent('CodeTerra contact from ' + name);
      const bodyText = encodeURIComponent('Name: ' + name + '\\nEmail: ' + email + '\\n\\n' + message);
      window.location.href = 'mailto:cazmirtech@gmail.com?subject=' + subject + '&body=' + bodyText;
      toast('Opening your email app…');
    } else {
      toast('Sending your message…');
    }
  });

  body.appendChild(form);
  panel.appendChild(body);
  wrap.appendChild(panel);
  wrap.appendChild(buildStaticBackLink());
  return wrap;
}

function buildStaticBackLink(){
  const nav = document.createElement('div');
  nav.className = 'lesson-nav-buttons';
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = '← Back to courses';
  b.addEventListener('click', ()=> location.hash = '#/welcome');
  nav.appendChild(b);
  return nav;
}

function renderStaticPage(id){
  const content = document.getElementById('content');
  content.innerHTML = '';
  setCourse('home');
  renderSidebar(id);
  let page;
  if(id === 'terms') page = buildTermsPage();
  else if(id === 'privacy') page = buildPrivacyPage();
  else page = buildContactPage();
  content.appendChild(page);
  forceScrollTop();
  try{ content.focus({preventScroll:true}); }catch(e){ content.focus(); }
  closeSidebarMobile();
}

/* ---------------------------------------------------------
   Router
   --------------------------------------------------------- */
function route(){
  let id = (location.hash || '').replace(/^#\/?/, '');
  if(!id) id = 'welcome';

  // Static legal / contact pages
  if(STATIC_PAGES.has(id)){
    renderStaticPage(id);
    return;
  }

  // Resolve lesson from ALL
  let globalIndex = idIndex[id];
  if(globalIndex === undefined){ id = 'welcome'; globalIndex = idIndex['welcome']; }

  const lesson = ALL_LESSONS[globalIndex];
  const course = (lesson && lesson.course) || 'home';
  setCourse(course === 'home' ? 'home' : course);

  // index within current LESSONS
  let index = LESSONS.findIndex(l => l.id === id);
  if(index < 0){
    id = 'welcome';
    setCourse('home');
    index = 0;
  }

  if(id !== 'welcome' && !isUnlocked(index)){
    toast('Complete the earlier lessons first 🔒');
    const target = firstAvailableId(currentCourse);
    location.hash = '#/' + target;
    return;
  }

  renderSidebar(id);
  renderLesson(LESSONS[index] || lesson, index);
  closeSidebarMobile();
}

window.addEventListener('hashchange', route);

/* ---------------------------------------------------------
   Remove any service worker / cache left by the old PWA version
   so returning visitors always get the live site.
   --------------------------------------------------------- */
function removeOldPWA(){
  if('serviceWorker' in navigator){
    navigator.serviceWorker.getRegistrations()
      .then(regs => regs.forEach(r => r.unregister()))
      .catch(()=>{});
  }
  if('caches' in window){
    caches.keys()
      .then(keys => keys.forEach(k => { if(k.indexOf('codeterra-') === 0) caches.delete(k); }))
      .catch(()=>{});
  }
}

/* ---------------------------------------------------------
   Init
   --------------------------------------------------------- */
function init(){
  // Stop the browser from auto-restoring a remembered scroll position on
  // load/reload — in a hash-routed single-page app this fights with our
  // own scroll-to-top logic and can leave the page scrolled past the
  // sticky header on first paint.
  if('scrollRestoration' in history){
    history.scrollRestoration = 'manual';
  }

  // The mobile address bar collapsing/expanding changes the visible
  // viewport size — exactly the moment a manual scroll "fixes" the
  // header — so proactively repaint the topbar whenever that happens,
  // instead of waiting for the user to scroll.
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize', forceStickyRepaint);
  }

  initTheme();
  initSidebarToggle();
  removeOldPWA();
  const yearEl = document.getElementById('footerYear');
  if(yearEl) yearEl.textContent = String(new Date().getFullYear());
  route();

  // Safety net for the very first paint: mobile browsers sometimes settle
  // their address-bar/viewport state a beat after load, so re-check shortly after.
  setTimeout(forceStickyRepaint, 350);
}

document.addEventListener('DOMContentLoaded', init);
})();
