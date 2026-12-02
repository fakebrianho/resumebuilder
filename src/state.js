import { TYPES, createSection, blankEntry } from './sections.js';
import { TEMPLATES, ACCENTS, PAPER, DENSITY } from './templates.js';
import { sampleResume } from './sample.js';
import { uid } from './util.js';

const KEY = 'resumemaker:v1';

export const app = {
  state: null,
  metrics: { pages: 1, scale: 1, baseScale: 1 },
  ui: {
    tab: 'content',
    openSections: new Set(['header']),
    openEntries: new Set(),
    active: null,
    scrollTo: null,
    posting: localStorage.getItem('resumemaker:posting') || '',
  },
  hooks: { editor() {}, preview() {} },
  history: [],
};

const pickEnum = (v, obj, fallback) => (v in obj ? v : fallback);
const str = (v) => (typeof v === 'string' ? v : '');

/** Make any loaded/imported object safe to render. Throws if it isn't a resume. */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.sections)) throw new Error('Not a resume file');
  const hd = raw.header || {};
  return {
    version: 1,
    template: TEMPLATES.some((t) => t.id === raw.template) ? raw.template : 'open',
    paper: pickEnum(raw.paper, PAPER, 'letter'),
    density: pickEnum(raw.density, DENSITY, 'normal'),
    accent: pickEnum(raw.accent, ACCENTS, 'ink'),
    autoFit: raw.autoFit !== false,
    header: {
      name: str(hd.name),
      headline: str(hd.headline),
      email: str(hd.email),
      phone: str(hd.phone),
      location: str(hd.location),
      links: str(hd.links),
    },
    sections: raw.sections
      .filter((s) => s && TYPES[s.type])
      .map((s) => {
        const base = createSection(s.type);
        const out = { ...base, ...s, id: str(s.id) || uid(), title: str(s.title) || base.title, hidden: !!s.hidden };
        if (base.entries) {
          out.entries = (Array.isArray(s.entries) ? s.entries : []).map((e) => ({ ...blankEntry(s.type), ...e, id: e?.id || uid() }));
        }
        if (base.groups) {
          out.groups = (Array.isArray(s.groups) ? s.groups : base.groups).map((g) => ({
            id: g?.id || uid(),
            label: str(g?.label),
            items: str(g?.items),
          }));
          if (!out.groups.length) out.groups = base.groups;
        }
        if ('text' in base) out.text = str(s.text);
        return out;
      }),
  };
}

export function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch {
    /* fall through to sample */
  }
  return sampleResume();
}

let saveTimer;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(app.state)), 200);
}

/** Re-render after a change. `structural` rebuilds the editor too (added/removed/moved things). */
export function commit({ structural = false } = {}) {
  save();
  if (structural) app.hooks.editor();
  app.hooks.preview();
}

/** Call before any structural change so it can be undone. */
export function snapshot() {
  app.history.push(JSON.stringify(app.state));
  if (app.history.length > 50) app.history.shift();
}

export function undo() {
  const prev = app.history.pop();
  if (!prev) return;
  app.state = JSON.parse(prev);
  commit({ structural: true });
}
