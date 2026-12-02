import { app, commit, snapshot } from './state.js';
import { h, icon, uid, wordCount } from './util.js';
import { TYPES, blankEntry } from './sections.js';
import { TEMPLATES, ACCENTS, PAPER, DENSITY, templateFor } from './templates.js';
import { drag, dropZone } from './dnd.js';
import { resolveSkills, SKILL_LAYOUTS } from './render.js';
import { runChecks, BEST_PRACTICES } from './lint.js';
import { addSection, handleDrop, deleteSection, focusSection, setOption, exportJSON, importJSON, resetTo } from './actions.js';

const ui = app.ui;
let panel;

export function initEditor() {
  panel = document.getElementById('panel');
  document.querySelectorAll('.tab').forEach((btn) =>
    btn.addEventListener('click', () => {
      ui.tab = btn.dataset.tab;
      panel.scrollTop = 0;
      renderEditor();
    }),
  );
}

export function renderEditor() {
  document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.tab));
  const scroll = panel.scrollTop;
  const view = ui.tab === 'design' ? designTab() : ui.tab === 'checks' ? checksTab() : contentTab();
  panel.replaceChildren(view);
  panel.scrollTop = scroll;
  panel.querySelectorAll('textarea').forEach(grow);

  if (ui.scrollTo) {
    const el = panel.querySelector(`[data-id="${CSS.escape(ui.scrollTo)}"]`);
    ui.scrollTo = null;
    if (el) {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      el.querySelector('input, textarea')?.focus({ preventScroll: true });
    }
  }
}

/* ---------- shared bits ---------- */

function grow(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight + 2}px`;
}

const iconBtn = (name, title, onclick, disabled) =>
  h('button', { class: 'icon-btn', title, 'aria-label': title, onclick, disabled }, icon(name));

const caret = (open) => h('span', { class: `caret${open ? ' open' : ''}` }, icon('caret'));

function seg(options, value, onPick) {
  return h(
    'div',
    { class: 'seg', role: 'radiogroup' },
    options.map(([v, label]) =>
      h('button', { class: v === value ? 'active' : '', role: 'radio', 'aria-checked': String(v === value), onclick: () => onPick(v) }, label),
    ),
  );
}

const BULLET_HINT = 'One per line. Start with a verb, end with a result. Use **bold** sparingly.';

/** A labeled input bound to obj[f.k]. `after` runs on every keystroke (e.g. to update a summary label). */
function field(obj, f, after) {
  const area = f.type === 'bullets' || f.type === 'textarea';
  const counter = f.counter ? h('span', { class: 'field-count' }) : null;
  const updateCount = () => {
    if (!counter) return;
    const n = wordCount(obj[f.k]);
    counter.textContent = `${n} / ~${f.counter} words`;
    counter.classList.toggle('over', n > f.counter);
  };
  const input = h(area ? 'textarea' : 'input', {
    type: area ? null : 'text',
    rows: area ? 3 : null,
    value: obj[f.k] ?? '',
    placeholder: f.ph || '',
    spellcheck: true,
    oninput: (e) => {
      obj[f.k] = e.target.value;
      if (area) grow(e.target);
      updateCount();
      after?.();
      commit();
    },
  });
  updateCount();
  const hint = f.hint || (f.type === 'bullets' ? BULLET_HINT : null);
  return h(
    'label',
    { class: `field${f.half ? ' half' : ''}` },
    h('span', { class: 'field-label' }, f.label, counter),
    input,
    hint ? h('span', { class: 'field-hint' }, hint) : null,
  );
}

const toggleIn = (set, id) => (set.has(id) ? set.delete(id) : set.add(id));

/* ---------- Content tab ---------- */

function contentTab() {
  const palette = h(
    'div',
    { class: 'palette' },
    Object.entries(TYPES).map(([type, t]) =>
      h(
        'button',
        {
          class: 'chip',
          draggable: true,
          title: t.blurb,
          ondragstart: (e) => drag.start(e, { kind: 'new', type }),
          ondragend: drag.end,
          onclick: () => addSection(type),
        },
        h('span', { class: 'chip-plus' }, '+'),
        t.label,
      ),
    ),
  );

  const list = h('div', { class: 'section-list' }, app.state.sections.map(sectionCard));
  dropZone(list, { items: (z) => z.querySelectorAll(':scope > .card'), onDrop: handleDrop });

  return h(
    'div',
    {},
    h(
      'div',
      { class: 'block' },
      h('div', { class: 'block-head' }, h('h3', {}, 'Add a section'), h('span', { class: 'muted' }, 'drag onto the page, or click')),
      palette,
    ),
    headerCard(),
    list,
    app.state.sections.length ? null : h('p', { class: 'empty-note' }, 'No sections yet — drag one in from above.'),
  );
}

function headerCard() {
  const hd = app.state.header;
  const open = ui.openSections.has('header');
  const summary = h('span', { class: 'card-sub' }, hd.name);
  const fields = [
    { k: 'name', label: 'Full name', ph: 'Jordan Ellis' },
    { k: 'headline', label: 'Headline', ph: 'Product Engineer', hint: 'The role you want — a job title, not a slogan.' },
    { k: 'email', label: 'Email', ph: 'you@example.com', half: true },
    { k: 'phone', label: 'Phone', ph: '(555) 555-0100', half: true },
    { k: 'location', label: 'Location', ph: 'City, State — no street address needed' },
    { k: 'links', label: 'Links', type: 'textarea', ph: 'linkedin.com/in/you\ngithub.com/you', hint: 'One per line. No need for https://' },
  ];
  return h(
    'div',
    { class: `card card-header${open ? ' open' : ''}${ui.active === 'header' ? ' active' : ''}`, 'data-id': 'header' },
    h(
      'div',
      { class: 'card-head' },
      h('span', { class: 'grip grip-fixed', title: 'The header always stays at the top' }),
      h(
        'button',
        { class: 'card-toggle', onclick: () => toggleSection('header') },
        caret(open),
        h('span', { class: 'card-title' }, 'Header'),
        summary,
      ),
    ),
    open ? h('div', { class: 'card-body fields' }, fields.map((f) => field(hd, f, () => (summary.textContent = hd.name)))) : null,
  );
}

function toggleSection(id) {
  const opening = !ui.openSections.has(id);
  toggleIn(ui.openSections, id);
  ui.active = opening ? id : ui.active === id ? null : ui.active;
  renderEditor();
  app.hooks.preview();
}

function sectionCard(s) {
  const t = TYPES[s.type];
  const open = ui.openSections.has(s.id);
  const titleEl = h('span', { class: 'card-title' }, s.title || t.label);
  let card;
  const head = h(
    'div',
    {
      class: 'card-head',
      draggable: true,
      ondragstart: (e) => {
        drag.start(e, { kind: 'move', id: s.id });
        e.dataTransfer.setDragImage(card, 24, 18);
      },
      ondragend: drag.end,
    },
    h('span', { class: 'grip', title: 'Drag to reorder' }, icon('grip')),
    h(
      'button',
      { class: 'card-toggle', onclick: () => toggleSection(s.id) },
      caret(open),
      titleEl,
      s.title.trim().toLowerCase() !== t.label.toLowerCase() ? h('span', { class: 'card-sub' }, t.label) : null,
    ),
    h(
      'div',
      { class: 'card-actions' },
      iconBtn(s.hidden ? 'eye-off' : 'eye', s.hidden ? 'Hidden — click to show on resume' : 'Hide from resume (keeps the content)', () => {
        snapshot();
        s.hidden = !s.hidden;
        commit({ structural: true });
      }),
      iconBtn('trash', 'Delete section', () => deleteSection(s.id)),
    ),
  );
  card = h(
    'div',
    { class: `card${open ? ' open' : ''}${s.hidden ? ' is-hidden' : ''}${ui.active === s.id ? ' active' : ''}`, 'data-id': s.id },
    head,
    open ? sectionBody(s, titleEl) : null,
  );
  return card;
}

function sectionBody(s, titleEl) {
  const t = TYPES[s.type];
  const heading = field(s, { k: 'title', label: 'Section heading', ph: t.label }, () => (titleEl.textContent = s.title || t.label));
  let body;
  if (t.kind === 'text') {
    body = field(s, {
      k: 'text',
      label: s.type === 'summary' ? 'Summary' : 'Content',
      type: 'textarea',
      ph: t.ph,
      counter: t.counter,
      hint: s.type === 'summary' ? 'Who you are, what you’re great at, what you want next. Skip “hard-working team player”.' : 'Start a line with “-” to make it a bullet.',
    });
  } else if (t.kind === 'skills') body = skillsEditor(s);
  else body = entriesEditor(s);
  return h('div', { class: 'card-body' }, heading, body);
}

/* entries (experience, education, …) */

function entriesEditor(s) {
  const t = TYPES[s.type];
  return h(
    'div',
    { class: 'entries' },
    s.entries.map((e, i) => entryBlock(s, e, i)),
    h(
      'button',
      {
        class: 'btn-add',
        onclick: () => {
          snapshot();
          const e = blankEntry(s.type);
          s.entries.push(e);
          ui.openEntries.add(e.id);
          ui.scrollTo = e.id;
          commit({ structural: true });
        },
      },
      `+ Add ${t.entryName}`,
    ),
  );
}

function entryControls(s, i) {
  const move = (d) => {
    snapshot();
    const [e] = s.entries.splice(i, 1);
    s.entries.splice(i + d, 0, e);
    commit({ structural: true });
  };
  return h(
    'div',
    { class: 'entry-actions' },
    iconBtn('up', 'Move up', () => move(-1), i === 0),
    iconBtn('down', 'Move down', () => move(1), i === s.entries.length - 1),
    iconBtn('x', 'Remove', () => {
      snapshot();
      s.entries.splice(i, 1);
      commit({ structural: true });
    }),
  );
}

function entryBlock(s, e, i) {
  const t = TYPES[s.type];
  const fieldsFor = (after) => h('div', { class: 'fields' }, t.fields.map((f) => field(e, f, after)));

  if (t.compact) {
    return h('div', { class: 'entry compact', 'data-id': e.id }, fieldsFor(), entryControls(s, i));
  }
  const open = ui.openEntries.has(e.id);
  const label = h('span', { class: 'entry-label' });
  const setLabel = () => {
    const txt = t.summary(e).filter((x) => x && x.trim()).join(' · ');
    label.textContent = txt || `New ${t.entryName}`;
    label.classList.toggle('placeholder', !txt);
  };
  setLabel();
  return h(
    'div',
    { class: `entry${open ? ' open' : ''}`, 'data-id': e.id },
    h(
      'div',
      { class: 'entry-head' },
      h(
        'button',
        {
          class: 'entry-toggle',
          onclick: () => {
            toggleIn(ui.openEntries, e.id);
            renderEditor();
          },
        },
        caret(open),
        label,
      ),
      entryControls(s, i),
    ),
    open ? fieldsFor(setLabel) : null,
  );
}

/* skills */

function skillsEditor(s) {
  const tpl = templateFor(app.state.template);
  const narrow = tpl.columns === 2 && tpl.side.includes('skills');
  const note = h('p', { class: 'field-hint skills-note' });
  const updateNote = () => {
    const r = resolveSkills(s, narrow);
    note.textContent = r.total
      ? `${r.total} skill${r.total === 1 ? '' : 's'} — shown as ${SKILL_LAYOUTS[r.layout].toLowerCase()}${s.layout === 'auto' ? ' (picked automatically)' : ''}.`
      : 'Separate skills with commas. Add a category name to group them.';
  };
  updateNote();
  const onType = () => {
    updateNote();
    commit();
  };

  const groups = s.groups.map((g, i) =>
    h(
      'div',
      { class: 'sk-edit' },
      h(
        'div',
        { class: 'sk-edit-row' },
        h('input', {
          type: 'text',
          class: 'sk-edit-label',
          value: g.label,
          placeholder: 'Category (optional)',
          oninput: (e) => {
            g.label = e.target.value;
            onType();
          },
        }),
        s.groups.length > 1
          ? iconBtn('x', 'Remove group', () => {
              snapshot();
              s.groups.splice(i, 1);
              commit({ structural: true });
            })
          : null,
      ),
      h('textarea', {
        rows: 2,
        value: g.items,
        placeholder: 'React, SQL, Figma, Public speaking',
        oninput: (e) => {
          g.items = e.target.value;
          grow(e.target);
          onType();
        },
      }),
    ),
  );

  return h(
    'div',
    { class: 'skills-editor' },
    h(
      'div',
      { class: 'field' },
      h('span', { class: 'field-label' }, 'Layout'),
      seg(Object.entries(SKILL_LAYOUTS), s.layout, (v) => {
        s.layout = v;
        commit({ structural: true });
      }),
    ),
    groups,
    note,
    h(
      'button',
      {
        class: 'btn-add',
        onclick: () => {
          snapshot();
          s.groups.push({ id: uid(), label: '', items: '' });
          commit({ structural: true });
        },
      },
      '+ Add category',
    ),
  );
}

/* ---------- Design tab ---------- */

function thumb(id) {
  const L = (w, cls = '') => h('i', { class: `tl ${cls}`, style: { width: `${w}%` } });
  const R = () => h('i', { class: 'tr' });
  const body = (n) => Array.from({ length: n }, (_, i) => L([92, 84, 70, 88][i % 4]));
  switch (id) {
    case 'classic':
      return [L(46, 'tn c'), L(66, 'c'), h('i', { class: 'gap' }), L(24, 'tk'), R(), ...body(3), h('i', { class: 'gap' }), L(24, 'tk'), R(), ...body(2)];
    case 'margin':
      return [L(50, 'tn'), L(40), R(), ...[3, 2, 2].map((n) => h('div', { class: 'trow' }, L(18, 'tk'), h('div', { class: 'tcol' }, body(n))))];
    case 'open':
      return [L(48, 'tn'), L(34), h('i', { class: 'gap' }), h('i', { class: 'gap' }), L(18, 'tk'), ...body(3), h('i', { class: 'gap' }), h('i', { class: 'gap' }), L(18, 'tk'), ...body(2)];
    case 'ivy':
      return [L(40, 'tn c bold'), L(70, 'c'), L(26, 'tk bold'), R(), h('div', { class: 'trow' }, L(34, 'bold'), h('i', { class: 'tsp' }), L(16)), ...body(3), L(26, 'tk bold'), R(), ...body(2)];
    case 'dateline':
      return [h('div', { class: 'trow' }, h('i', { class: 'tdc' }), h('div', { class: 'tcol' }, L(54, 'tn'), L(40))), ...[3, 2, 2].map((n) => h('div', { class: 'trow' }, h('div', { class: 'tdc' }, L(80)), h('div', { class: 'tcol' }, body(n))))];
    case 'split':
      return [h('div', { class: 'trow tsplit-head' }, h('div', { class: 'tcol' }, L(70, 'tn'), L(50)), h('div', { class: 'tcol tright' }, L(70), L(55), L(60))), h('i', { class: 'tr thick' }), L(22, 'tk'), ...body(3), h('i', { class: 'gap' }), L(22, 'tk'), ...body(2)];
    case 'sidebar':
      return [L(50, 'tn'), L(40), R(), h('div', { class: 'tsplit' }, h('div', { class: 'tcol' }, L(30, 'tk'), ...body(6)), h('div', { class: 'tcol tside' }, L(50, 'tk'), ...body(3), L(50, 'tk'), ...body(2)))];
    default:
      return [L(44, 'tn bold'), L(60), h('i', { class: 'gap' }), L(26, 'tk bold'), R(), ...body(3), h('i', { class: 'gap' }), L(26, 'tk bold'), R(), ...body(2)];
  }
}

function designTab() {
  const st = app.state;
  return h(
    'div',
    { class: 'design' },
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Template'),
      h(
        'div',
        { class: 'tpl-grid' },
        TEMPLATES.map((t) =>
          h(
            'button',
            { class: `tpl${st.template === t.id ? ' active' : ''}`, onclick: () => setOption('template', t.id) },
            h('div', { class: `thumb thumb-${t.id}` }, thumb(t.id)),
            h('div', { class: 'tpl-name' }, t.name),
            h('div', { class: 'tpl-note' }, t.note),
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Accent'),
      h(
        'div',
        { class: 'swatches' },
        Object.entries(ACCENTS).map(([k, a]) =>
          h(
            'button',
            { class: `swatch${st.accent === k ? ' active' : ''}`, title: a.label, onclick: () => setOption('accent', k) },
            h('span', { class: 'swatch-dot', style: { background: a.color } }),
            a.label,
          ),
        ),
      ),
    ),
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Spacing'),
      seg(Object.entries(DENSITY).map(([k, d]) => [k, d.label]), st.density, (v) => setOption('density', v)),
    ),
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Paper'),
      seg(Object.entries(PAPER).map(([k, p]) => [k, p.label]), st.paper, (v) => setOption('paper', v)),
      h('p', { class: 'field-hint' }, 'US Letter for the US & Canada, A4 nearly everywhere else.'),
    ),
    h(
      'div',
      { class: 'block' },
      h(
        'label',
        { class: 'check-row' },
        h('input', { type: 'checkbox', checked: st.autoFit, onchange: (e) => setOption('autoFit', e.target.checked) }),
        h(
          'span',
          {},
          h('strong', {}, 'Shrink to fit one page'),
          h('span', { class: 'field-hint' }, 'If you spill just past one page, text shrinks a touch — at most 8%, never below 9.5pt. Past that, cut words instead; cramped type is the top complaint from people who read resumes.'),
        ),
      ),
    ),
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Your data'),
      h('p', { class: 'field-hint' }, 'Everything saves automatically in this browser. Export a copy to keep versions or move computers.'),
      h(
        'div',
        { class: 'btn-row' },
        h('button', { class: 'btn', onclick: exportJSON }, 'Export .json'),
        h('button', { class: 'btn', onclick: importJSON }, 'Import .json'),
      ),
      h(
        'div',
        { class: 'btn-row' },
        h('button', { class: 'btn ghost', onclick: () => resetTo('blank') }, 'Start blank'),
        h('button', { class: 'btn ghost', onclick: () => resetTo('sample') }, 'Load sample'),
      ),
    ),
  );
}

/* ---------- Checks tab ---------- */

let postingTimer;
let checkListEl;

function checkItems() {
  return runChecks(app.state, app.metrics, ui.posting).map((c) =>
    h(
      'li',
      {},
      h(
        'button',
        { class: `check ${c.level}`, disabled: !c.id, onclick: c.id ? () => focusSection(c.id) : null },
        h('span', { class: 'check-dot' }),
        h('span', {}, c.msg),
      ),
    ),
  );
}

/** Refresh just the list (keeps focus in the posting box). */
export function refreshCheckList() {
  if (ui.tab === 'checks' && checkListEl?.isConnected) checkListEl.replaceChildren(...checkItems());
}

function checksTab() {
  checkListEl = h('ul', { class: 'check-list' }, checkItems());
  return h(
    'div',
    { class: 'checks' },
    h(
      'div',
      { class: 'block' },
      h('div', { class: 'block-head' }, h('h3', {}, 'Checks'), h('span', { class: 'muted' }, 'updates as you type')),
      checkListEl,
    ),
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Compare with a job posting'),
      h(
        'label',
        { class: 'field' },
        h('textarea', {
          rows: 3,
          value: ui.posting,
          placeholder: 'Paste the posting here (optional). Stays in this browser.',
          oninput: (e) => {
            ui.posting = e.target.value;
            localStorage.setItem('resumemaker:posting', ui.posting);
            grow(e.target);
            clearTimeout(postingTimer);
            postingTimer = setTimeout(() => app.hooks.afterPreview?.(), 300);
          },
        }),
        h('span', { class: 'field-hint' }, 'Flags sentences you copied straight from it. Tailor what you emphasize, but keep it in your words.'),
      ),
    ),
    h(
      'div',
      { class: 'block' },
      h('h3', {}, 'Good habits'),
      h('ul', { class: 'habits' }, BEST_PRACTICES.map((p) => h('li', {}, p))),
    ),
  );
}

