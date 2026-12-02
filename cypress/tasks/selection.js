/**
 * Which tests run (UI-Test-Design.md §9): the PRIORITY, AREA, CATEGORY, TAGS, EXCLUDE_TAGS and
 * CASE variables, minus the opt-in groups that aren't enabled (prodimage, seed). Node side.
 *
 * The selection becomes a `@cypress/grep` tag expression (`grepTags`: space = OR, `+` = AND,
 * `-` = NOT) that the browser applies to each test, and the same expression picks the spec files
 * here, so a spec without a selected test isn't even opened. Tags are read from the specs with
 * find-test-names (a dependency of @cypress/grep), the same parser grep uses.
 */
import fs from 'node:fs';
import path from 'node:path';
import { findEffectiveTestTagsIn } from 'find-test-names';
import { env, ROOT } from './env.js';

const list = (value) =>
  String(value ?? '')
    .split(/[,\s]+/)
    .map((s) => s.trim().toLowerCase().replace(/^@/, ''))
    .filter(Boolean);

/** Every combination of one value from each list (AND of ORs → OR of ANDs). */
const product = (lists) => lists.reduce((acc, values) => acc.flatMap((a) => values.map((v) => [...a, v])), [[]]);

/**
 * The selection from the environment. Returns `{ grepTags, grep, describe }`; `grepTags` is ''
 * when every test is selected.
 */
export function selectionFromEnv(source = process.env) {
  const groups = [list(source.PRIORITY), list(source.AREA), list(source.CATEGORY), list(source.TAGS)].filter(
    (g) => g.length,
  );
  const exclude = list(source.EXCLUDE_TAGS);
  if (!env.PRODIMAGE) exclude.push('prodimage');
  if (!(env.SEED && env.ADMIN_PASSWORD)) exclude.push('seed');
  const not = exclude.map((tag) => `-@${tag}`);
  const terms = product(groups).map((and) => [...and.map((tag) => `@${tag}`), ...not].join('+'));
  const grepTags = terms.filter(Boolean).join(' ');
  // CASE: an ID prefix, or several separated by `;` or `,` (UT-AUTH-01; UT-PL-04-H1).
  const grep = (source.CASE ?? '')
    .split(/[;,]/)
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean)
    .join('; ');
  const describe = [
    groups.length ? groups.map((g) => g.join('|')).join(' & ') : 'all tests',
    exclude.length ? `without ${exclude.join(', ')}` : '',
    grep ? `case ${grep}*` : '',
  ]
    .filter(Boolean)
    .join(', ');
  return { grepTags, grep, describe };
}

/** `grepTags` semantics of @cypress/grep: OR of terms; a term is an AND of tags, `-@x` = NOT. */
export function tagsMatch(grepTags, tags) {
  if (!grepTags) return true;
  const have = new Set(tags);
  return grepTags
    .split(' ')
    .filter(Boolean)
    .some((term) => term.split('+').every((tag) => (tag.startsWith('-') ? !have.has(tag.slice(1)) : have.has(tag))));
}

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : e.name.endsWith('.cy.js') ? [p] : [];
  });
}

/** Every test of every spec: `{ file, title, tags }` (title is the full title; tags effective). */
export function allTests(specDir = path.join(ROOT, 'cypress', 'e2e')) {
  return walk(specDir)
    .sort()
    .flatMap((file) =>
      Object.entries(findEffectiveTestTagsIn(file)).map(([title, tags]) => ({
        file,
        title,
        tags: tags.effectiveTags ?? tags,
      })),
    );
}

/** The spec files with at least one selected test. */
export function selectedSpecs({ grepTags, grep }, tests = allTests()) {
  // `grep` is one title part or several separated by `;` (any of them), as in @cypress/grep.
  const parts = String(grep ?? '')
    .split(';')
    .map((p) => p.trim().toUpperCase())
    .filter(Boolean);
  const titleMatches = (title) => !parts.length || parts.some((p) => title.toUpperCase().includes(p));
  const picked = tests.filter((t) => tagsMatch(grepTags, t.tags) && titleMatches(t.title));
  return { specs: [...new Set(picked.map((t) => t.file))], count: picked.length };
}
