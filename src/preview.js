import { app } from './state.js';
import { renderResume } from './render.js';
import { templateFor, ACCENTS, PAPER, DENSITY } from './templates.js';
import { drag, dropZone } from './dnd.js';
import { handleDrop, focusSection } from './actions.js';

let wrap, page, pageRule;
const MIN_FIT = 0.92; // shrink at most 8%…
const MIN_PT = 9.5; // …and never below 9.5pt. Small type is the first thing reviewers complain about.

export function initPreview() {
  wrap = document.getElementById('preview');
  page = document.getElementById('page');
  pageRule = document.createElement('style');
  document.head.append(pageRule);

  dropZone(page, {
    zone: (e) => e.target.closest?.('.r-col') || page.querySelector('.r-col'),
    items: (z) => z.querySelectorAll(':scope > .r-sec'),
    onDrop: handleDrop,
  });
  page.addEventListener('dragstart', (e) => {
    const sec = e.target.closest?.('.r-sec');
    if (sec) drag.start(e, { kind: 'move', id: sec.dataset.id });
  });
  page.addEventListener('dragend', drag.end);
  page.addEventListener('click', (e) => {
    if (e.target.closest('a')) e.preventDefault();
    const sec = e.target.closest('.r-sec');
    if (sec) focusSection(sec.dataset.id);
    else if (e.target.closest('.r-header')) focusSection('header');
  });

  new ResizeObserver(applyZoom).observe(wrap);
}

function applyZoom() {
  const paper = PAPER[app.state.paper];
  const avail = wrap.clientWidth - 64;
  page.style.zoom = Math.max(0.4, Math.min(1.2, avail / (paper.w * 96)));
}

export function renderPreview() {
  const st = app.state;
  const tpl = templateFor(st.template);
  const paper = PAPER[st.paper];
  const dens = DENSITY[st.density];

  page.className = `page tpl-${tpl.id}`;
  page.style.setProperty('--w', `${paper.w}in`);
  page.style.setProperty('--h', `${paper.h}in`);
  page.style.setProperty('--m', `${dens.margin}in`);
  page.style.setProperty('--accent', ACCENTS[st.accent].color);
  page.style.setProperty('--pt', `${tpl.pt}pt`);
  page.style.setProperty('--lh', dens.lh);
  page.innerHTML = `<div class="ruler"></div><div class="r-inner">${renderResume(st, tpl, app.ui.active)}</div>`;
  pageRule.textContent = `@page { size: ${paper.css}; margin: ${dens.margin}in; }`;

  fit(dens, paper, tpl);
  applyZoom();
  app.hooks.afterPreview?.();
}

/** Measure content in inches, optionally shrink to one page, and draw page-break markers. */
function fit(dens, paper, tpl) {
  const ruler = page.querySelector('.ruler');
  const inner = page.querySelector('.r-inner');
  const usable = paper.h - dens.margin * 2;
  const measure = () => inner.offsetHeight / ruler.offsetHeight;

  let scale = dens.scale;
  page.style.setProperty('--scale', scale);
  let height = measure();

  if (app.state.autoFit && height > usable) {
    // only worth shrinking if it's a near miss
    const floor = Math.max(dens.scale * MIN_FIT, MIN_PT / tpl.pt);
    while (height > usable && scale > floor) {
      scale = Math.max(floor, +(scale - 0.01).toFixed(3));
      page.style.setProperty('--scale', scale);
      height = measure();
    }
    if (height > usable) {
      // didn't fit even at the floor — don't leave text needlessly small
      scale = dens.scale;
      page.style.setProperty('--scale', scale);
      height = measure();
    }
  }

  const pages = Math.max(1, Math.ceil((height - 0.02) / usable));
  app.metrics = { pages, scale, baseScale: dens.scale, height, usable, pt: +(tpl.pt * scale).toFixed(2) };

  page.style.minHeight = `calc(var(--h) * ${pages})`;
  for (let k = 1; k < pages; k++) {
    const line = document.createElement('div');
    line.className = 'pbreak';
    line.style.top = `${dens.margin + k * usable}in`;
    line.innerHTML = `<span>Page ${k + 1} starts here</span>`;
    page.append(line);
  }
}
