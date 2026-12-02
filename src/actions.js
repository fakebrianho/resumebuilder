import { app, commit, snapshot, undo, normalize } from './state.js';
import { createSection, TYPES } from './sections.js';
import { sampleResume } from './sample.js';
import { runChecks } from './lint.js';
import { h } from './util.js';

const ui = app.ui;
const findSection = (id) => app.state.sections.find((s) => s.id === id);

function openNew(s) {
  ui.openSections.add(s.id);
  ui.active = s.id;
  ui.scrollTo = s.id;
  ui.tab = 'content';
  if (s.entries?.[0]) ui.openEntries.add(s.entries[0].id);
}

function place(sec, target) {
  const arr = app.state.sections;
  const from = arr.indexOf(sec);
  if (from >= 0) arr.splice(from, 1);
  let idx = arr.length;
  if (target?.id) {
    const t = arr.findIndex((x) => x.id === target.id);
    if (t >= 0) idx = target.pos === 'before' ? t : t + 1;
  }
  arr.splice(idx, 0, sec);
}

export function addSection(type) {
  snapshot();
  const s = createSection(type);
  place(s, null);
  openNew(s);
  commit({ structural: true });
}

export function handleDrop(p, target) {
  if (p.kind === 'new') {
    snapshot();
    const s = createSection(p.type);
    place(s, target);
    openNew(s);
  } else {
    const s = findSection(p.id);
    if (!s || target.id === s.id) return;
    snapshot();
    place(s, target);
  }
  commit({ structural: true });
}

export function deleteSection(id) {
  const s = findSection(id);
  if (!s) return;
  snapshot();
  app.state.sections = app.state.sections.filter((x) => x !== s);
  ui.openSections.delete(id);
  if (ui.active === id) ui.active = null;
  commit({ structural: true });
  toast(`Deleted “${s.title || TYPES[s.type].label}”`, { label: 'Undo', fn: undo });
}

export function focusSection(id) {
  ui.tab = 'content';
  ui.openSections.add(id);
  ui.active = id;
  ui.scrollTo = id;
  app.hooks.editor();
  app.hooks.preview();
}

export function setOption(key, value) {
  if (app.state[key] === value) return;
  snapshot();
  app.state[key] = value;
  commit({ structural: true });
}

/* ---------- data in / out ---------- */

const fileBase = () =>
  (app.state.header.name.trim() || 'Resume').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');

export function exportJSON() {
  const blob = new Blob([JSON.stringify(app.state, null, 2)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `${fileBase()}-resume.json` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function importJSON() {
  document.getElementById('import-input').click();
}

export function resetTo(kind) {
  snapshot();
  if (kind === 'sample') app.state = sampleResume();
  else {
    const keep = { template: app.state.template, paper: app.state.paper, density: app.state.density, accent: app.state.accent };
    app.state = { ...sampleResume(), ...keep, header: { name: '', headline: '', email: '', phone: '', location: '', links: '' }, sections: [] };
    for (const t of ['summary', 'experience', 'education', 'skills']) app.state.sections.push(createSection(t));
  }
  ui.openSections = new Set(['header']);
  ui.tab = 'content';
  commit({ structural: true });
  toast(kind === 'sample' ? 'Loaded the sample resume' : 'Started a blank resume', { label: 'Undo', fn: undo });
}

/* ---------- chrome ---------- */

let toastTimer;
export function toast(msg, action) {
  const el = document.getElementById('toast');
  el.replaceChildren(
    h('span', {}, msg),
    action ? h('button', { class: 'toast-btn', onclick: () => { action.fn(); el.classList.remove('show'); } }, action.label) : null,
  );
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
}

/** Runs after every preview render: page count, check count, undo state. */
export function updateChrome() {
  const m = app.metrics;
  const pill = document.getElementById('page-count');
  const pct = Math.round((m.scale / m.baseScale) * 100);
  pill.textContent = `${m.pages} page${m.pages === 1 ? '' : 's'}${pct < 100 ? ` · text at ${pct}% to fit` : ''}`;
  pill.classList.toggle('warn', m.pages > 1);

  const issues = runChecks(app.state, m, ui.posting).filter((c) => c.level !== 'ok');
  const count = document.getElementById('check-count');
  count.textContent = issues.length || '';
  count.classList.toggle('has-warn', issues.some((c) => c.level === 'warn'));

  document.getElementById('undo-btn').disabled = !app.history.length;
  app.hooks.checks?.();
}

export function initActions() {
  document.getElementById('undo-btn').addEventListener('click', undo);

  let savedTitle = document.title;
  window.addEventListener('beforeprint', () => {
    savedTitle = document.title;
    document.title = `${fileBase()}-Resume`; // becomes the default PDF filename
  });
  window.addEventListener('afterprint', () => { document.title = savedTitle; });

  document.getElementById('print-btn').addEventListener('click', () => {
    toast('In the print dialog, choose “Save as PDF” and turn off headers & footers.');
    setTimeout(() => window.print(), 60);
  });

  document.getElementById('import-input').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = normalize(JSON.parse(await file.text()));
      snapshot();
      app.state = data;
      commit({ structural: true });
      toast(`Imported ${file.name}`, { label: 'Undo', fn: undo });
    } catch {
      toast('That file isn’t a resume exported from here.');
    }
  });

  document.addEventListener('keydown', (e) => {
    const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && !typing) {
      e.preventDefault();
      undo();
    }
  });
}
