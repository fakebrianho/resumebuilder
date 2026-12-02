import { lines, wordCount } from './util.js';
import { TYPES } from './sections.js';
import { resolveSkills } from './render.js';

const WEAK = /^(responsible for|helped|assisted( with)?|worked on|worked with|duties included|tasked with|involved in|participated in|in charge of|handled|was )/i;
const FIRST_PERSON = /(^|[\s(])(I|I'm|I've|I'd|me|my|myself)(?=[\s,.;:!?)]|$)/i;
const HAS_NUMBER = /\d|%|\$|€|£|\b(one|two|three|four|five|six|seven|eight|nine|ten|dozen|hundred|thousand|million|double|triple|half)\b/i;
const BASIC_SKILLS = /^(microsoft (word|office)|ms office|word|excel|email|internet|typing|outlook|windows)$/i;

// Stock phrasing that reads as machine-written or filler. Reviewers skim right past it.
const AI_TELLS = [
  [/\bat the intersection of\b|\bwhere \w+(?: \w+)? meets \w+/i, 'at the intersection of / where X meets Y'],
  [/\bpassionate about\b/i, 'passionate about'],
  [/\bproven track record\b/i, 'proven track record'],
  [/\bresults[- ]driven\b/i, 'results-driven'],
  [/\bdetail[- ]oriented\b/i, 'detail-oriented'],
  [/\bteam player\b/i, 'team player'],
  [/\bfast[- ]paced\b/i, 'fast-paced'],
  [/\bdynamic\b/i, 'dynamic'],
  [/\bsynerg/i, 'synergy'],
  [/\bleverag(e|ed|ing)\b/i, 'leverage'],
  [/\bspearhead(ed|ing)?\b/i, 'spearheaded'],
  [/\bdelv(e|ed|ing)\b/i, 'delve'],
  [/\btapestry\b/i, 'tapestry'],
  [/\b(seamless(ly)?|robust|cutting[- ]edge|innovative|transformative)\b/i, 'seamless / robust / cutting-edge'],
  [/\bthrive[sd]? in\b/i, 'thrive in'],
  [/\bdrive (impact|results|value)\b/i, 'drive impact'],
  [/\bstakeholder alignment\b/i, 'stakeholder alignment'],
  [/\bend[- ]to[- ]end\b/i, 'end-to-end'],
];

const words = (s) => String(s || '').toLowerCase().match(/[a-z0-9%$+#.]+/g) || [];

/** Phrases of 7+ words that appear verbatim in both the resume and a job posting. */
export function copiedPhrases(resumeText, posting, n = 7) {
  const pw = words(posting);
  if (pw.length < n) return [];
  const grams = new Set();
  for (let i = 0; i + n <= pw.length; i++) grams.add(pw.slice(i, i + n).join(' '));
  const rw = words(resumeText);
  const out = [];
  let start = -1;
  let end = -1;
  for (let i = 0; i + n <= rw.length; i++) {
    if (grams.has(rw.slice(i, i + n).join(' '))) {
      if (start < 0 || i > end) { if (start >= 0) out.push(rw.slice(start, end).join(' ')); start = i; }
      end = i + n;
    }
  }
  if (start >= 0) out.push(rw.slice(start, end).join(' '));
  return out;
}

/** All the prose a reader would read, for phrase-level checks. */
export function resumeText(st) {
  const parts = [st.header.headline];
  for (const s of st.sections.filter((x) => !x.hidden)) {
    if (s.text) parts.push(s.text);
    for (const e of s.entries || []) parts.push(e.role, e.bullets, e.details, e.name);
  }
  return parts.filter(Boolean).join('\n');
}

const yearOf = (s) => {
  if (/present|current|now/i.test(s || '')) return 9999;
  const ys = String(s || '').match(/(19|20)\d{2}/g);
  return ys ? +ys[ys.length - 1] : null;
};

const BULLET_KEY = { experience: 'bullets', volunteer: 'bullets', projects: 'bullets' };

/** Returns [{ level: 'warn'|'tip'|'ok', msg, id }] — id is a section id (or 'header') to jump to. */
export function runChecks(st, m, posting = '') {
  const out = [];
  const add = (level, msg, id = null) => out.push({ level, msg, id });
  const hd = st.header;

  if (!hd.name.trim()) add('warn', 'Add your name at the top.', 'header');
  if (!hd.email.trim()) add('warn', 'Add an email address so people can reach you.', 'header');
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(hd.email.trim())) add('warn', 'Your email address looks mistyped.', 'header');
  if (!hd.phone.trim()) add('tip', 'Consider adding a phone number — some recruiters still call first.', 'header');

  // length
  if (m.pages > 2) add('warn', `Your resume runs ${m.pages} pages. Two is the ceiling for almost everyone.`);
  else if (m.pages === 2) add('tip', 'Two pages is fine with 10+ years of experience. Otherwise, aim for one.');
  if (m.pt && m.pt < 10) add('warn', `Body text is ${m.pt}pt. Keep it at 10pt or above and cut words instead — small, crowded type is the most common complaint from people who read resumes.`);
  if (st.density === 'compact' && m.pages === 1 && m.height < m.usable * 0.85) add('tip', 'You have room to spare. Switch Spacing to Normal or Roomy and let it breathe.');
  if (m.scale / m.baseScale < 0.95) add('tip', `Text was shrunk to ${Math.round((m.scale / m.baseScale) * 100)}% to fit. Trimming a bullet or two will read better.`);

  const vis = st.sections.filter((s) => !s.hidden);
  const exp = vis.find((s) => s.type === 'experience');
  const edu = vis.find((s) => s.type === 'education');
  if (!exp && !vis.some((s) => s.type === 'projects')) add('tip', 'Most resumes need an Experience section (or Projects, if you’re just starting out).');
  if (exp && edu && vis.indexOf(edu) < vis.indexOf(exp) && exp.entries.filter((e) => e.role || e.org).length >= 2) {
    add('tip', 'With real work history, Experience usually goes above Education.', edu.id);
  }

  const verbCount = new Map();

  for (const s of vis) {
    const t = TYPES[s.type];
    const name = s.title || t.label;

    if (t.kind === 'text') {
      if (!s.text.trim()) { add('tip', `“${name}” is empty — fill it in or hide it.`, s.id); continue; }
      const n = wordCount(s.text);
      if (s.type === 'summary' && n > 70) add('tip', `Your summary is ${n} words. Under 60 gets read; longer gets skimmed.`, s.id);
      if (FIRST_PERSON.test(s.text)) add('tip', `Drop “I” and “my” in “${name}” — resumes are written in implied first person.`, s.id);
    }

    if (t.kind === 'skills') {
      const r = resolveSkills(s, false);
      if (!r.total) add('tip', `“${name}” is empty — add a few skills or hide it.`, s.id);
      if (r.total > 20) add('warn', `${r.total} skills reads as a keyword list, not evidence. Keep the handful you'd want to be asked about.`, s.id);
      else if (r.total > 12) add('tip', `${r.total} skills is a lot. Keep the ones that match the jobs you want.`, s.id);
      // Skills nobody can see you using. Show the skill in a bullet rather than only listing it.
      const proof = vis
        .filter((x) => x.type !== 'skills')
        .flatMap((x) => [x.text, ...(x.entries || []).flatMap((e) => [e.bullets, e.details, e.role, e.name])])
        .join(' ')
        .toLowerCase();
      const norm = (x) => x.toLowerCase().replace(/\.js$/, '').replace(/[^a-z0-9+#]/g, '');
      const proofNorm = proof.replace(/[^a-z0-9+#\s]/g, '');
      const unshown = r.all.filter((x) => !proof.includes(x.toLowerCase()) && !proofNorm.includes(norm(x)));
      if (r.total >= 4 && unshown.length >= Math.max(3, r.total / 2)) {
        add('tip', `Show, don’t list: ${unshown.slice(0, 5).map((x) => `“${x}”`).join(', ')}${unshown.length > 5 ? ` and ${unshown.length - 5} more` : ''} never come up in your experience or projects. Mention them where you used them, or drop them.`, s.id);
      }
      const basic = r.all.filter((x) => BASIC_SKILLS.test(x));
      if (basic.length) add('tip', `Skip basics like ${basic.map((b) => `“${b}”`).join(', ')} — they’re assumed.`, s.id);
      if (r.total > 12 && !r.groups.some((g) => g.label)) add('tip', `With ${r.total} skills, grouping them (e.g. Languages, Tools) makes them easier to scan.`, s.id);
    }

    if (t.kind === 'entries') {
      const filled = s.entries.filter((e) => t.fields.some((f) => String(e[f.k] || '').trim()));
      if (!filled.length) { add('tip', `“${name}” is empty — fill it in or hide it.`, s.id); continue; }

      if (s.type === 'experience' || s.type === 'volunteer') {
        const noDates = filled.filter((e) => !e.start.trim() && !e.end.trim());
        if (noDates.length) add('warn', `${noDates.length === 1 ? `“${noDates[0].role || noDates[0].org}” is` : `${noDates.length} roles are`} missing dates.`, s.id);
        const years = filled.map((e) => yearOf(e.end) ?? yearOf(e.start));
        const known = years.filter((y) => y != null);
        if (known.some((y, i) => i > 0 && y > known[i - 1])) add('tip', `List “${name}” most recent first.`, s.id);
      }

      const key = BULLET_KEY[s.type];
      if (!key) continue;
      const all = [];
      for (const e of filled) {
        const bs = lines(e[key]);
        all.push(...bs);
        const label = e.role || e.name || e.org;
        if (s.type === 'experience' && bs.length === 0 && label) add('tip', `“${label}” has no bullet points. Two or three results make it count.`, s.id);
        if (bs.length > 6) add('tip', `“${label}” has ${bs.length} bullets. 3–5 strong ones beat 8 okay ones.`, s.id);
      }
      const weak = all.filter((b) => WEAK.test(b));
      if (weak.length) {
        const phrase = weak[0].match(WEAK)[0].trim();
        add('warn', `${weak.length === 1 ? 'A bullet starts' : `${weak.length} bullets start`} with “${phrase}…”. Lead with what you did: Built, Led, Cut, Grew, Shipped.`, s.id);
      }
      const fp = all.filter((b) => FIRST_PERSON.test(b));
      if (fp.length) add('tip', `${fp.length} bullet${fp.length > 1 ? 's use' : ' uses'} “I” or “my”. Start with the verb instead.`, s.id);
      const long = all.filter((b) => b.length > 210);
      if (long.length) add('tip', `${long.length} bullet${long.length > 1 ? 's run' : ' runs'} past two lines. Tighten so each one reads in a glance.`, s.id);
      if (s.type === 'experience' && all.length >= 3) {
        const q = all.filter((b) => HAS_NUMBER.test(b)).length;
        if (q / all.length < 0.4) add('tip', `Only ${q} of ${all.length} bullets include a number. Add scale or results: users, %, $, time saved.`, s.id);
      }
      const periods = all.filter((b) => /\.$/.test(b)).length;
      if (periods && periods !== all.length) add('tip', `Some bullets end with a period and some don’t in “${name}”. Pick one.`, s.id);
      for (const b of all) {
        const v = b.split(/\s+/)[0].toLowerCase().replace(/[^a-z-]/g, '');
        if (v) verbCount.set(v, (verbCount.get(v) || 0) + 1);
      }
    }
  }

  // Phrasing that reads as generated or filler
  const text = resumeText(st);
  const tells = AI_TELLS.filter(([re]) => re.test(text)).map(([, label]) => label);
  if (tells.length) add('tip', `Stock phrasing: ${tells.slice(0, 4).map((t) => `“${t}”`).join(', ')}. Reviewers see these constantly and read them as filler. Say the specific thing you did.`);
  const dashes = (text.match(/—/g) || []).length;
  if (dashes >= 4) add('tip', `${dashes} em dashes. Lots of them is a common tell of AI-written text — try commas or full stops.`);

  if (posting.trim()) {
    const copied = copiedPhrases(text, posting);
    if (copied.length) add('warn', `${copied.length} phrase${copied.length > 1 ? 's are' : ' is'} copied word-for-word from the job posting (“${copied[0].slice(0, 70)}${copied[0].length > 70 ? '…' : ''}”). The person reading it wrote that posting. Use your own words.`);
    else add('ok', 'Nothing copied word-for-word from the posting.');
  }

  for (const [verb, n] of verbCount) {
    if (n >= 3) add('tip', `${n} bullets start with “${verb[0].toUpperCase() + verb.slice(1)}”. Vary your verbs.`);
  }

  if (!out.some((c) => c.level !== 'ok')) add('ok', 'Nothing to flag. Read it aloud once more, then send it.');
  const rank = { warn: 0, tip: 1, ok: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

export const BEST_PRACTICES = [
  'Let it breathe. 10–11pt type and real white space beat squeezing more in — cutting half of what’s crammed in is usually possible.',
  'Show skills, don’t list them. “Built X in Python” proves more than a row of keywords.',
  'Write it in your own words. Don’t mirror the job posting — the person reading it wrote it, and can read your LinkedIn too.',
  'If an AI tool or agent helped, you’re still the one sending it. Every line should be true and something you can talk about.',
  'Put the most important things on page one. Page two often doesn’t get read.',
  'One page if you have under ~10 years of experience. Two at most.',
  '3–5 bullets per role. Each starts with a verb and ends with a result.',
  'Numbers make claims believable: users, revenue, time saved, team size.',
  'Tailor the headline, summary and top bullets to each posting.',
  'Leave out photos, age, marital status and “References available on request”.',
  'Applying through a big company portal? A single-column template (Classic, Margin, Plain) parses most reliably.',
  'Send a PDF named like FirstName-LastName-Resume.pdf.',
];
