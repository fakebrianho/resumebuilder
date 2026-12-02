import { esc, lines } from './util.js';

/* ---------- small pieces ---------- */

const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

const dates = (a, b) => {
  a = (a || '').trim();
  b = (b || '').trim();
  return a && b ? `${esc(a)} – ${esc(b)}` : esc(a || b);
};

function bullets(text) {
  const ls = lines(text);
  return ls.length ? `<ul>${ls.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>` : '';
}

/** Paragraphs, with lines starting "-" grouped into bullet lists. */
function textBlock(text) {
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map((l) => `<li>${inline(l)}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const raw of String(text || '').split('\n')) {
    const l = raw.trim();
    if (!l) { flush(); continue; }
    const m = l.match(/^[-•*–]\s*(.*)/);
    if (m) list.push(m[1]);
    else { flush(); out.push(`<p>${inline(l)}</p>`); }
  }
  flush();
  return out.length ? `<div class="r-text">${out.join('')}</div>` : '';
}

/** Wrap an entry's content, moving the date into its own column for timeline-style templates. */
function dated(tpl, when, inner, extra = '') {
  if (tpl.dateCol) return `<div class="r-entry r-dated ${extra}"><div class="r-when">${when}</div><div class="r-what">${inner}</div></div>`;
  return `<div class="r-entry ${extra}">${inner}</div>`;
}

function roleEntry(tpl, title, org, loc, when, body) {
  if (!title && !org && !when && !lines(body).length) return '';
  const dateSpan = when && !tpl.dateCol ? `<span class="r-date">${when}</span>` : '';
  const locSpan = loc ? `<span class="r-loc">${esc(loc)}</span>` : '';
  let head;
  if (tpl.orgFirst) {
    // Company · Location / Title · Dates
    head = `${org || loc ? `<div class="r-line"><span class="r-strong r-org">${esc(org)}</span>${locSpan}</div>` : ''}
      ${title || dateSpan ? `<div class="r-line r-sub"><span class="r-role">${esc(title)}</span>${dateSpan}</div>` : ''}`;
  } else if (tpl.dateCol) {
    head = `<div class="r-line"><span><span class="r-strong">${esc(title)}</span>${org ? `<span class="r-comma">, </span><span class="r-org">${esc(org)}</span>` : ''}</span>${locSpan}</div>`;
  } else {
    head = `<div class="r-line"><span class="r-strong">${esc(title)}</span>${dateSpan}</div>
      ${org || loc ? `<div class="r-line r-sub"><span class="r-org">${esc(org)}</span>${locSpan}</div>` : ''}`;
  }
  return dated(tpl, when, head + bullets(body));
}

function miniEntry(e, tpl) {
  if (!e.name && !e.issuer) return '';
  const inner = `<div class="r-line"><span><span class="r-strong">${esc(e.name)}</span>${
    e.issuer ? `<span class="r-comma">, </span><span class="r-org">${esc(e.issuer)}</span>` : ''
  }</span>${e.date && !tpl.dateCol ? `<span class="r-date">${esc(e.date)}</span>` : ''}</div>`;
  return dated(tpl, esc(e.date), inner, 'r-mini');
}

const hrefFor = (l) => (/^(https?:|mailto:)/i.test(l) ? l : `https://${l}`);
const prettyLink = (l) => l.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

/* ---------- skills: the self-sizing part ---------- */

const splitItems = (s) => String(s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean);

export const SKILL_LAYOUTS = {
  auto: 'Auto',
  inline: 'One line',
  columns: 'Columns',
  grouped: 'By category',
};

/**
 * Decide how a skills section should lay out, based on what's in it:
 *  - categories present           → label / items rows
 *  - few items, or long phrases   → single wrapped line
 *  - many short items             → columns sized to the longest item
 */
export function resolveSkills(s, narrow) {
  const groups = (s.groups || [])
    .map((g) => ({ label: (g.label || '').trim(), items: splitItems(g.items) }))
    .filter((g) => g.items.length);
  const all = groups.flatMap((g) => g.items);
  const total = all.length;
  const labeled = groups.some((g) => g.label);
  const avg = total ? all.reduce((n, x) => n + x.length, 0) / total : 0;

  let layout = s.layout || 'auto';
  if (layout === 'grouped' && !labeled) layout = 'auto';
  if (layout === 'auto') {
    if (labeled) layout = 'grouped';
    else if (narrow) layout = total <= 8 ? 'columns' : 'inline';
    else layout = total <= 8 || avg > 22 ? 'inline' : 'columns';
  }
  return { groups, all, total, layout };
}

function renderSkills(s, narrow) {
  const r = resolveSkills(s, narrow);
  if (!r.total) return '';
  if (r.layout === 'inline') {
    return `<p class="sk-inline">${r.all.map(esc).join('<span class="r-sep"> · </span>')}</p>`;
  }
  if (r.layout === 'columns') {
    const longest = Math.max(...r.all.map((x) => x.length));
    const min = Math.max(6.5, longest * 0.52 + 1.4).toFixed(1);
    return `<ul class="sk-cols" style="grid-template-columns:repeat(auto-fill,minmax(${min}em,1fr))">${r.all
      .map((x) => `<li>${esc(x)}</li>`)
      .join('')}</ul>`;
  }
  // grouped
  if (narrow) {
    return `<div class="sk-stacked">${r.groups
      .map((g) => `<div class="sk-group">${g.label ? `<div class="sk-label">${esc(g.label)}</div>` : ''}<div>${g.items.map(esc).join(', ')}</div></div>`)
      .join('')}</div>`;
  }
  return `<div class="sk-grouped">${r.groups
    .map((g) => `<div class="sk-label">${esc(g.label)}</div><div class="sk-items">${g.items.map(esc).join(', ')}</div>`)
    .join('')}</div>`;
}

/* ---------- sections ---------- */

const RENDER = {
  summary: (s) => textBlock(s.text),
  custom: (s) => textBlock(s.text),
  experience: (s, n, t) => s.entries.map((e) => roleEntry(t, e.role, e.org, e.location, dates(e.start, e.end), e.bullets)).join(''),
  volunteer: (s, n, t) => s.entries.map((e) => roleEntry(t, e.role, e.org, e.location, dates(e.start, e.end), e.bullets)).join(''),
  education: (s, n, t) => s.entries.map((e) => roleEntry(t, e.degree, e.school, e.location, dates(e.start, e.end), e.details)).join(''),
  projects: (s, n, t) =>
    s.entries
      .map((e) => {
        if (!e.name && !lines(e.bullets).length) return '';
        const link = e.link ? `<a class="r-link" href="${esc(hrefFor(e.link.trim()))}">${esc(prettyLink(e.link.trim()))}</a>` : '';
        const inner = `<div class="r-line"><span><span class="r-strong">${esc(e.name)}</span>${link ? `<span class="r-proj-link"> · ${link}</span>` : ''}</span>${
          e.date && !t.dateCol ? `<span class="r-date">${esc(e.date)}</span>` : ''
        }</div>${bullets(e.bullets)}`;
        return dated(t, esc(e.date), inner);
      })
      .join(''),
  certifications: (s, n, t) => s.entries.map((e) => miniEntry(e, t)).join(''),
  awards: (s, n, t) => s.entries.map((e) => miniEntry(e, t)).join(''),
  languages: (s) => {
    const items = s.entries
      .filter((e) => e.name)
      .map((e) => `<span class="r-lang"><span class="r-strong">${esc(e.name)}</span>${e.level ? ` <span class="r-muted">— ${esc(e.level)}</span>` : ''}</span>`);
    return items.length ? `<p class="r-inline">${items.join('<span class="r-sep"> · </span>')}</p>` : '';
  },
  skills: renderSkills,
};

function renderSection(s, narrow, activeId, tpl) {
  const body = RENDER[s.type](s, narrow, tpl).trim();
  const cls = ['r-sec', `r-${s.type}`, body ? '' : 'r-sec-empty', s.id === activeId ? 'is-active' : ''].filter(Boolean).join(' ');
  return `<section class="${cls}" data-id="${esc(s.id)}" draggable="true">
    <h2 class="r-title">${esc(s.title)}</h2>
    <div class="r-content">${body || '<p class="r-empty">Empty — add content in the editor</p>'}</div>
  </section>`;
}

function renderHeader(hd, active) {
  const contact = [];
  if (hd.email.trim()) contact.push(`<a href="mailto:${esc(hd.email.trim())}">${esc(hd.email.trim())}</a>`);
  if (hd.phone.trim()) contact.push(`<a href="tel:${esc(hd.phone.replace(/[^\d+]/g, ''))}">${esc(hd.phone.trim())}</a>`);
  if (hd.location.trim()) contact.push(esc(hd.location.trim()));
  for (const l of lines(hd.links)) contact.push(`<a href="${esc(hrefFor(l))}">${esc(prettyLink(l))}</a>`);
  return `<header class="r-header${active ? ' is-active' : ''}">
    <h1 class="r-name${hd.name.trim() ? '' : ' r-placeholder'}">${esc(hd.name.trim() || 'Your Name')}</h1>
    ${hd.headline.trim() ? `<p class="r-headline">${esc(hd.headline.trim())}</p>` : ''}
    ${contact.length ? `<p class="r-contact">${contact.map((c) => `<span>${c}</span>`).join('')}</p>` : ''}
  </header>`;
}

export function renderResume(st, tpl, activeId) {
  const header = renderHeader(st.header, activeId === 'header');
  const secs = st.sections.filter((s) => !s.hidden);
  if (tpl.columns === 2) {
    const isSide = (s) => tpl.side.includes(s.type);
    const main = secs.filter((s) => !isSide(s)).map((s) => renderSection(s, false, activeId, tpl)).join('');
    const side = secs.filter(isSide).map((s) => renderSection(s, true, activeId, tpl)).join('');
    return `${header}<div class="r-body two"><div class="r-col r-main">${main}</div><div class="r-col r-side">${side}</div></div>`;
  }
  return `${header}<div class="r-body r-col">${secs.map((s) => renderSection(s, false, activeId, tpl)).join('')}</div>`;
}
