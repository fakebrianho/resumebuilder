/*
 * pt:       base body size before scaling. Nothing ships below 10pt.
 * orgFirst: entries lead with the company/school (Ivy style) instead of the title.
 * dateCol:  dates sit in their own left column (CV / timeline style).
 */
export const TEMPLATES = [
  { id: 'open', name: 'Open', note: 'Sans serif, generous spacing. Easiest on a skimming reader.', pt: 10.75, columns: 1 },
  { id: 'classic', name: 'Classic', note: 'Serif with a centered header and small-caps headings.', pt: 10.5, columns: 1 },
  { id: 'ivy', name: 'Ivy', note: 'Company first, title second. The standard campus-career format.', pt: 11, columns: 1, orgFirst: true },
  { id: 'margin', name: 'Margin', note: 'Headings sit in the left margin. Calm and scannable.', pt: 10.25, columns: 1 },
  { id: 'dateline', name: 'Dateline', note: 'Dates in their own column. Your timeline reads at a glance.', pt: 10.25, columns: 1, dateCol: true },
  { id: 'split', name: 'Split header', note: 'Name on the left, contact details stacked on the right.', pt: 10.5, columns: 1 },
  {
    id: 'sidebar',
    name: 'Two-column',
    note: 'Skills & education run alongside your experience.',
    pt: 10,
    columns: 2,
    side: ['skills', 'education', 'languages', 'certifications', 'awards'],
  },
  { id: 'plain', name: 'Plain', note: 'Arial, no frills. Safest for applicant tracking systems.', pt: 10.5, columns: 1 },
];

export const ACCENTS = {
  ink: { label: 'Ink', color: '#1d1c1a' },
  navy: { label: 'Navy', color: '#1f3b5c' },
  forest: { label: 'Forest', color: '#2c4a36' },
  oxblood: { label: 'Oxblood', color: '#6a2b2b' },
  slate: { label: 'Slate', color: '#4a5560' },
};

/** Sizes in inches. */
export const PAPER = {
  letter: { label: 'US Letter', w: 8.5, h: 11, css: 'letter' },
  a4: { label: 'A4', w: 8.27, h: 11.69, css: 'A4' },
};

export const DENSITY = {
  comfortable: { label: 'Roomy', scale: 1.05, margin: 0.75, lh: 1.5 },
  normal: { label: 'Normal', scale: 1, margin: 0.65, lh: 1.42 },
  compact: { label: 'Tight', scale: 0.96, margin: 0.5, lh: 1.34 },
};

export const templateFor = (id) => TEMPLATES.find((t) => t.id === id) || TEMPLATES[0];
