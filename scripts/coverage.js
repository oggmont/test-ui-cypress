#!/usr/bin/env node
/**
 * Maps every case of the design (UI-Test-Design.md §11 and §12) to the test that implements it,
 * and checks each test's tags against its ID (§9).
 *
 *   node scripts/coverage.js [path/to/UI-Test-Design.md]            check: exit 1 on a problem
 *   node scripts/coverage.js --write docs/COVERAGE.md [design path]  also write the table
 *
 * The design is looked up in DESIGN, then ../design-system-runlist/UI-Test-Design.md, then
 * stack/design-system-runlist/UI-Test-Design.md (the CI checkout). Without a design (e.g. under
 * act), only the tag rules are checked.
 *
 * Tag rules: one priority (@p1 | @p2 | @p3); @p1 only on an H1; @p3 on L and P cases, on the
 * mock, prodimage, collab, seed and a11y tags, and where the design marks the case P3; the
 * category tag that matches the letter; the area tag on the describe; @known-issue with @F-nn.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findEffectiveTestTagsIn } from 'find-test-names';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const writeAt = args.indexOf('--write');
const output = writeAt >= 0 ? args.splice(writeAt, 2)[1] : null;
const designPath = [
  args[0],
  process.env.DESIGN,
  path.join(ROOT, '..', 'design-system-runlist', 'UI-Test-Design.md'),
  path.join(ROOT, 'stack', 'design-system-runlist', 'UI-Test-Design.md'),
]
  .filter(Boolean)
  .find((p) => fs.existsSync(p));

const CATEGORY = {
  H: 'happy',
  U: 'unauth',
  I: 'invalid',
  E: 'empty',
  N: 'notfound',
  F: 'role',
  L: 'limit',
  P: 'stale',
  R: 'failure',
};
const P3_TAGS = ['@mock', '@prodimage', '@collab', '@seed', '@a11y'];
const ID = /^(UT-([A-Z0-9]+)-(\d{2}))(?:-([HUIENFLPR])(\d+))?$/;

// ---- the design's cases ------------------------------------------------------------------------
const design = [];
if (designPath) {
  let flow = null;
  let section = 0;
  for (const line of fs.readFileSync(designPath, 'utf8').split('\n')) {
    const h2 = /^## (\d+)\./.exec(line);
    if (h2) section = Number(h2[1]);
    if (section !== 11 && section !== 12) continue;
    const h4 = /^#### (UT-[A-Z0-9]+-\d{2}) (.+)$/.exec(line);
    if (h4) {
      flow = { id: h4[1], title: h4[2], p3: false };
      continue;
    }
    // A flow whose intro says P3 (UT-NAV-05, UT-ROLE-01, UT-A11Y-01): every case is p3.
    if (flow && /^`?[a-z]+`?(, `?[a-z]+`?)*,? P3\b|^P3\./.test(line.trim())) flow.p3 = true;
    const cells = line.split('|').map((c) => c.trim());
    if (cells.length < 4 || cells[1] === 'ID' || /^-+$/.test(cells[1])) continue;
    const p3 = /\bP3\b/.test(cells.slice(2).join(' '));
    if (section === 11 && flow && /^[HUIENFLPR]\d+$/.test(cells[1])) {
      design.push({
        id: `${flow.id}-${cells[1]}`,
        flow: `${flow.id} ${flow.title}`,
        title: cells[2],
        p3: p3 || flow.p3,
      });
    } else if (section === 12 && /^UT-X-\d{2}$/.test(cells[1])) {
      design.push({ id: cells[1], flow: 'UT-X Cross-cutting tests', title: cells[2], p3 });
    }
  }
}
const designById = new Map(design.map((c) => [c.id, c]));

// ---- the tests ---------------------------------------------------------------------------------
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.cy.js') ? [p] : [];
  });
}

const problems = [];
const implemented = new Map();
let testCount = 0;
for (const file of walk(path.join(ROOT, 'cypress', 'e2e')).sort()) {
  const rel = path.relative(ROOT, file);
  for (const [fullTitle, info] of Object.entries(findEffectiveTestTagsIn(file))) {
    testCount += 1;
    const tags = info.effectiveTags ?? [];
    const idText = fullTitle.match(/\bUT-[A-Z0-9]+-\d{2}(?:-[HUIENFLPR]\d+)?(?=\s)/g)?.pop();
    const m = idText && ID.exec(idText);
    if (!m) {
      problems.push(`${rel}: "${fullTitle}" doesn't start with a case ID`);
      continue;
    }
    const [, , area, , letter, n] = m;
    const files = implemented.get(idText) ?? new Set();
    files.add(rel);
    implemented.set(idText, files);

    const say = (msg) => problems.push(`${rel}: ${idText}: ${msg} (tags ${tags.join(' ')})`);
    const prios = tags.filter((t) => /^@p[123]$/.test(t));
    if (prios.length !== 1) say('needs exactly one of @p1 @p2 @p3');
    const prio = prios[0];
    const mustP3 =
      letter === 'L' || letter === 'P' || tags.some((t) => P3_TAGS.includes(t)) || designById.get(idText)?.p3;
    if (mustP3 && prio !== '@p3') say('must be @p3 (L/P case, an opt-in tag, or P3 in the design)');
    if (prio === '@p1' && !(letter === 'H' && n === '1')) say('@p1 is for H1 cases only');
    if (letter === 'H' && n === '1' && !mustP3 && prio !== '@p1') say('an H1 is @p1');
    if (letter && !tags.includes(`@${CATEGORY[letter]}`)) say(`needs the category tag @${CATEGORY[letter]}`);
    if (!tags.includes(`@${area.toLowerCase()}`)) say(`needs the area tag @${area.toLowerCase()}`);
    const findings = tags.filter((t) => /^@F-\d+$/.test(t));
    if (tags.includes('@known-issue') !== findings.length > 0) say('@known-issue goes together with @F-nn');
  }
}

const missing = design.filter((c) => !implemented.has(c.id));
const extra = designPath ? [...implemented.keys()].filter((id) => !designById.has(id)) : [];

console.log(
  designPath
    ? `${design.length} design cases (${path.relative(process.cwd(), designPath)}), ${design.length - missing.length} with a test; ${testCount} tests.`
    : `Design not found (set DESIGN= or clone design-system-runlist next to this repo): tag rules only; ${testCount} tests.`,
);
if (missing.length) console.log(`Missing:\n  ${missing.map((c) => `${c.id} ${c.title}`).join('\n  ')}`);
if (extra.length) console.log(`Tests whose ID isn't in the design: ${extra.join(', ')}`);
if (problems.length) console.log(`Tag problems:\n  ${problems.join('\n  ')}`);
if (!missing.length && !extra.length && !problems.length)
  console.log('Every design case has a test, and every test is tagged by the rules.');

if (output && designPath) {
  const rows = design.map((c) => {
    const files = [...(implemented.get(c.id) ?? [])].map((f) => `[${path.basename(f)}](../${f})`).join(', ');
    return `| ${c.id} | ${c.title.replace(/\|/g, '\\|')} | ${c.p3 ? 'p3' : ''} | ${files || '**missing**'} |`;
  });
  const md = [
    '# Coverage',
    '',
    "Every case of [UI-Test-Design.md](https://github.com/oggmont/design-system-runlist/blob/main/UI-Test-Design.md) §11 and §12 and the spec that implements it. Generated by `make coverage`; don't edit by hand.",
    '',
    `**${design.length - missing.length} of ${design.length} cases have a test** (${testCount} tests: some cases are data-driven). The opt-in groups (\`prodimage\`, \`seed\`) run only when enabled; known UI differences are in [FINDINGS.md](FINDINGS.md).`,
    '',
    '| Case | Design | Marked P3 | Spec |',
    '|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(ROOT, output), md);
  console.log(`Wrote ${output}`);
}

process.exit(missing.length || extra.length || problems.length ? 1 : 0);
