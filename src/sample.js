import { createSection, blankEntry } from './sections.js';
import { uid } from './util.js';

const sec = (type, data) => Object.assign(createSection(type), data);
const entries = (type, list) => list.map((e) => Object.assign(blankEntry(type), e));

export function sampleResume() {
  return {
    version: 1,
    template: 'open',
    paper: 'letter',
    density: 'normal',
    accent: 'ink',
    autoFit: true,
    header: {
      name: 'Jordan Ellis',
      headline: 'Product Engineer',
      email: 'jordan.ellis@example.com',
      phone: '(555) 014-2290',
      location: 'Portland, OR',
      links: 'linkedin.com/in/jordanellis\ngithub.com/jellis',
    },
    sections: [
      sec('summary', {
        text:
          'Product engineer with seven years of experience building web apps. Happiest taking a vague request, talking to the people who will use it, and shipping something small that works. Most recently led the checkout rebuild at Fernwood.',
      }),
      sec('experience', {
        entries: entries('experience', [
          {
            role: 'Senior Product Engineer',
            org: 'Fernwood',
            location: 'Remote',
            start: 'Mar 2022',
            end: 'Present',
            bullets:
              'Led the rebuild of checkout in React, TypeScript and Node.js, lifting conversion from 2.1% to 2.9% in one quarter\nCut median page load from 3.8s to 1.2s by moving rendering to the edge and trimming 400 KB of JavaScript\nMentored 4 engineers through their first on-call rotations; wrote the incident runbook the team still uses',
          },
          {
            role: 'Software Engineer',
            org: 'Harbor & Pine',
            location: 'Portland, OR',
            start: 'Jun 2019',
            end: 'Feb 2022',
            bullets:
              'Built an internal scheduling tool in Python, adopted by 120 field staff, replacing three spreadsheets and a whiteboard\nDesigned a Postgres reporting pipeline that turned a 6-hour weekly export into a 5-minute job\nShipped the company’s first public API and its docs; 30 partners integrated in the first year',
          },
          {
            role: 'Web Developer',
            org: 'Little Bay Digital',
            location: 'Seattle, WA',
            start: 'Aug 2017',
            end: 'May 2019',
            bullets:
              'Delivered 15+ client websites on schedule, from discovery through launch\nAdded automated tests to the agency’s starter kit, catching regressions before client review',
          },
        ]),
      }),
      sec('skills', {
        layout: 'auto',
        groups: [{ id: uid(), label: '', items: 'TypeScript, React, Node.js, PostgreSQL, Python' }],
      }),
      sec('projects', {
        entries: entries('projects', [
          {
            name: 'Tidepool',
            link: 'github.com/jellis/tidepool',
            date: '2023',
            bullets: 'Open-source tide chart app for kayakers; about 8,000 visitors a month',
          },
        ]),
      }),
      sec('education', {
        entries: entries('education', [
          {
            degree: 'B.S. Computer Science',
            school: 'University of Oregon',
            location: 'Eugene, OR',
            start: '2013',
            end: '2017',
            details: 'Minor in Graphic Design',
          },
        ]),
      }),
    ],
  };
}
