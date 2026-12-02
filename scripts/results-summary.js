#!/usr/bin/env node
/**
 * Markdown summary of a run and the quality gate.
 *
 *   node scripts/results-summary.js [reports/results*.json …]
 *
 * Reads the results files the suite writes after a run (one per CI shard; all of reports/ by
 * default), prints the summary, appends it to $GITHUB_STEP_SUMMARY when set (the run page in
 * Actions) and exits 1 when the run must fail:
 *   - a failed test that isn't a known issue (docs/FINDINGS.md: tags @known-issue + @F-nn), or
 *   - a known issue that now passes (fixed? remove its tags and update FINDINGS.md), unless the
 *     issue is intermittent (it depends on the run's data), or
 *   - with KNOWN_ISSUES=fail, a failed known issue too, or
 *   - no results at all.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
/** Findings that show up on some runs only (e.g. ones that depend on generated usernames). None open now. */
const INTERMITTENT = new Set([]);

const args = process.argv.slice(2);
const files = args.length
  ? args
  : fs.existsSync(path.join(ROOT, 'reports'))
    ? fs
        .readdirSync(path.join(ROOT, 'reports'))
        .filter((f) => /^results(-\d+)?\.json$/.test(f))
        .map((f) => path.join(ROOT, 'reports', f))
    : [];
if (!files.length) {
  console.error('No results (reports/results*.json): did the tests run?');
  process.exit(1);
}

const runs = files.map((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const strictKnown = (process.env.KNOWN_ISSUES ?? runs[0].knownIssuesMode ?? 'xfail').toLowerCase() === 'fail';
const tests = runs.flatMap((r) => r.tests);

const failedState = (t) => t.state === 'failed';
const known = (t) => (t.knownIssues ?? []).length > 0;
const intermittent = (t) => (t.knownIssues ?? []).some((id) => INTERMITTENT.has(id));
const area = (t) => t.title.match(/UT-([A-Z0-9]+)-/)?.[1] ?? 'OTHER';
const id = (t) => t.title.match(/\bUT-[A-Z0-9]+-\d{2}(-[HUIENFLPR]\d+)?\b/)?.[0] ?? t.title;
const name = (t) => t.title.slice(t.title.indexOf(id(t)));

const failed = tests.filter((t) => failedState(t) && !known(t));
const expected = tests.filter((t) => failedState(t) && known(t));
const fixed = tests.filter((t) => t.state === 'passed' && known(t) && !intermittent(t));
const passed = tests.filter((t) => t.state === 'passed');
const skipped = tests.filter((t) => t.state !== 'passed' && !failedState(t));
const flaky = tests.filter((t) => t.state === 'passed' && t.attempts > 1);

const byArea = new Map();
for (const t of tests) {
  const row = byArea.get(area(t)) ?? { total: 0, passed: 0, failed: 0, known: 0, skipped: 0 };
  row.total += 1;
  if (t.state === 'passed') row.passed += 1;
  else if (failedState(t) && known(t)) row.known += 1;
  else if (failedState(t)) row.failed += 1;
  else row.skipped += 1;
  byArea.set(area(t), row);
}

const ok = !failed.length && !fixed.length && !(strictKnown && expected.length) && tests.length > 0;
const minutes = runs
  .map((r) => (r.startedAt && r.endedAt ? (new Date(r.endedAt) - new Date(r.startedAt)) / 60000 : 0))
  .reduce((a, b) => Math.max(a, b), 0)
  .toFixed(1);
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|');

const lines = [
  `## Runlist UI tests (Cypress): ${ok ? '✅ passed' : '❌ failed'}`,
  '',
  `${tests.length} tests${runs.length > 1 ? ` in ${runs.length} shards` : ''}, ${minutes} min, ${runs[0].browser}, ` +
    `Cypress ${runs[0].cypress ?? ''}: **${passed.length} passed**, **${failed.length} failed**, ` +
    `${expected.length} known issues, ${skipped.length} skipped. Runs: ${runs.map((r) => r.run).join(', ')}.`,
  '',
  '| Area | Tests | Passed | Failed | Known issue | Skipped |',
  '|---|---:|---:|---:|---:|---:|',
  ...[...byArea.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([a, r]) => `| ${a} | ${r.total} | ${r.passed} | ${r.failed} | ${r.known} | ${r.skipped} |`),
  '',
];

function table(title, rows, detail, note) {
  if (!rows.length) return;
  lines.push(`### ${title}`, '', ...(note ? [note, ''] : []), '| Test | Detail |', '|---|---|');
  for (const t of rows) lines.push(`| ${esc(name(t))} | ${esc(detail(t))} |`);
  lines.push('');
}

table('Failed', failed, (t) => t.error);
table(
  'Known issues (expected failures)',
  expected,
  (t) => `${t.knownIssues.join(', ')}: ${t.error}`,
  `The UI differs from the design here; see docs/FINDINGS.md.${strictKnown ? ' KNOWN_ISSUES=fail: they fail the run.' : ''}`,
);
table(
  'Known issues that now pass',
  fixed,
  (t) => `${t.knownIssues.join(', ')}: fixed? Remove the tags and update docs/FINDINGS.md`,
);
table('Flaky (passed on a retry)', flaky, (t) => `${t.attempts} attempts`);

const markdown = lines.join('\n');
console.log(markdown);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
process.exit(ok ? 0 : 1);
