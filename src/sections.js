import { uid } from './util.js';

const roleFields = (titleLabel, titlePh, orgLabel, orgPh) => [
  { k: 'role', label: titleLabel, ph: titlePh },
  { k: 'org', label: orgLabel, ph: orgPh, half: true },
  { k: 'location', label: 'Location', ph: 'Remote', half: true },
  { k: 'start', label: 'Start', ph: 'Mar 2021', half: true },
  { k: 'end', label: 'End', ph: 'Present', half: true },
  { k: 'bullets', label: 'Accomplishments', type: 'bullets', ph: 'Cut page load from 3.8s to 1.2s by…' },
];

/**
 * Every section type the user can drag onto the page.
 * kind: 'text' (free text), 'entries' (repeatable items), 'skills' (grouped tags).
 */
export const TYPES = {
  summary: {
    label: 'Summary',
    blurb: '2–3 lines on who you are and what you do best',
    kind: 'text',
    ph: 'Product engineer with 7 years building…',
    counter: 60,
  },
  experience: {
    label: 'Experience',
    blurb: 'Jobs, most recent first',
    kind: 'entries',
    entryName: 'position',
    fields: roleFields('Job title', 'Senior Product Engineer', 'Company', 'Fernwood'),
    summary: (e) => [e.role, e.org],
  },
  education: {
    label: 'Education',
    blurb: 'Degrees, schools, bootcamps',
    kind: 'entries',
    entryName: 'school',
    fields: [
      { k: 'degree', label: 'Degree', ph: 'B.S. Computer Science' },
      { k: 'school', label: 'School', ph: 'University of Oregon', half: true },
      { k: 'location', label: 'Location', ph: 'Eugene, OR', half: true },
      { k: 'start', label: 'Start', ph: '2013', half: true },
      { k: 'end', label: 'End', ph: '2017', half: true },
      { k: 'details', label: 'Details (optional)', type: 'bullets', ph: 'Minor in Design', hint: 'Honors, GPA if 3.5+, relevant coursework. One per line.' },
    ],
    summary: (e) => [e.degree, e.school],
  },
  skills: {
    label: 'Skills',
    blurb: 'Lays itself out based on how many you add',
    kind: 'skills',
  },
  projects: {
    label: 'Projects',
    blurb: 'Side projects, open source, case studies',
    kind: 'entries',
    entryName: 'project',
    fields: [
      { k: 'name', label: 'Project', ph: 'Tidepool — tide chart app' },
      { k: 'link', label: 'Link', ph: 'github.com/you/project', half: true },
      { k: 'date', label: 'Date', ph: '2023', half: true },
      { k: 'bullets', label: 'What it is / impact', type: 'bullets', ph: 'Used by 8,000 people a month' },
    ],
    summary: (e) => [e.name],
  },
  volunteer: {
    label: 'Volunteering',
    blurb: 'Community and unpaid work',
    kind: 'entries',
    entryName: 'role',
    fields: roleFields('Role', 'Mentor', 'Organization', 'Code for Portland'),
    summary: (e) => [e.role, e.org],
  },
  certifications: {
    label: 'Certifications',
    blurb: 'Licenses and certificates',
    kind: 'entries',
    entryName: 'certification',
    compact: true,
    fields: [
      { k: 'name', label: 'Certification', ph: 'AWS Certified Developer' },
      { k: 'issuer', label: 'Issuer', ph: 'Amazon Web Services', half: true },
      { k: 'date', label: 'Date', ph: '2023', half: true },
    ],
    summary: (e) => [e.name],
  },
  awards: {
    label: 'Awards',
    blurb: 'Honors and recognition',
    kind: 'entries',
    entryName: 'award',
    compact: true,
    fields: [
      { k: 'name', label: 'Award', ph: 'Engineering Excellence Award' },
      { k: 'issuer', label: 'From', ph: 'Fernwood', half: true },
      { k: 'date', label: 'Date', ph: '2024', half: true },
    ],
    summary: (e) => [e.name],
  },
  languages: {
    label: 'Languages',
    blurb: 'Spoken languages',
    kind: 'entries',
    entryName: 'language',
    compact: true,
    fields: [
      { k: 'name', label: 'Language', ph: 'Spanish', half: true },
      { k: 'level', label: 'Proficiency', ph: 'Fluent', half: true },
    ],
    summary: (e) => [e.name],
  },
  custom: {
    label: 'Custom',
    blurb: 'Publications, interests, anything else',
    kind: 'text',
    ph: '- Start lines with a dash for bullets\nOr just write a paragraph.',
  },
};

export function blankEntry(type) {
  const e = { id: uid() };
  for (const f of TYPES[type].fields) e[f.k] = '';
  return e;
}

export function createSection(type) {
  const t = TYPES[type];
  const s = { id: uid(), type, title: t.label, hidden: false };
  if (t.kind === 'text') s.text = '';
  if (t.kind === 'entries') s.entries = [blankEntry(type)];
  if (t.kind === 'skills') {
    s.layout = 'auto';
    s.groups = [{ id: uid(), label: '', items: '' }];
  }
  return s;
}
