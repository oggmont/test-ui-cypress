/**
 * Node-side events and tasks (setupNodeEvents): the run's data, per-test users and their
 * cleanup, API arrangements, and the results file the quality gate reads.
 *
 *   before:run   dev guard, warm the dev server
 *   run:data     the fixture users and playlists (created on the first call)
 *   test:cleanup after every test: delete the users it created (passed or failed)
 *   after:run    delete every user left, write reports/results.json
 */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { env, assertDev, ROOT } from './env.js';
import { TestUser, revoke } from './users.js';
import { runData, freshUser, newUsername, cleanupTest, tearDownRun } from './run-data.js';
import { allTests } from './selection.js';

const require = createRequire(import.meta.url);
let axeSource = null;

const log = (...args) => console.log('\x1b[34m[runlist]\x1b[0m', ...args);

/** Ask the Vite dev server for every screen's module once, so the first test doesn't wait for it. */
async function warmUp() {
  const started = Date.now();
  const modules = [
    '/',
    '/src/main.jsx',
    ...['Login', 'Signup', 'Home', 'Songs', 'Discover', 'Playlist', 'Profile'].map((p) => `/src/pages/${p}Page.jsx`),
  ];
  for (const m of modules) {
    await fetch(`${env.UI_URL}${m}`, { signal: AbortSignal.timeout(30_000) }).catch(() => {});
  }
  const res = await fetch(`${env.UI_URL}/login`, { signal: AbortSignal.timeout(30_000) }).catch((e) => e);
  if (!(res instanceof Response) || !res.ok) {
    throw new Error(`The UI doesn't answer at ${env.UI_URL} (${res.message ?? res.status}). Start it: make stack-up`);
  }
  log(`UI answers at ${env.UI_URL} (warm-up ${Date.now() - started} ms)`);
}

/**
 * The §5.3 helpers the browser may call, by name: `cy.task('arrange', { as, action, args })`.
 * Catalog-based helpers get the run's catalog. Results are plain JSON.
 */
const ACTIONS = {
  // Optional arguments arrive as null from the browser (JSON): `?? undefined` keeps the defaults.
  playlist: (u, name, options) => u.playlist(name, options ?? undefined),
  favorite: (u, id) => u.favorite(id),
  unfavorite: (u, id) => u.unfavorite(id),
  fiveFavorites: (u, names) => u.fiveFavorites(names ?? undefined),
  fill: async (u, id, n) => u.fill(id, n, (await runData()).catalog),
  touch: async (u, id) => u.touch(id, (await runData()).catalog),
  rename: (u, id, name) => u.rename(id, name),
  addTracks: (u, id, tracks, position) => u.addTracks(id, tracks, position),
  deletePlaylist: (u, id) => u.deletePlaylist(id),
  playlistsUpTo: (u, n, prefix) => u.playlistsUpTo(n, prefix ?? undefined),
  getPlaylist: (u, id) => u.getPlaylist(id),
  tracksOf: (u, id) => u.tracksOf(id),
  ownedPlaylists: (u) => u.ownedPlaylists(),
  favorites: (u) => u.favorites(),
  me: (u) => u.me(),
};

const firstLine = (text) =>
  String(text ?? '')
    .split('\n')
    .map((l) => l.trim())
    .find(Boolean) ?? '';

/** reports/results.json: one row per test, with its tags, for scripts/results-summary.js. */
function writeResults(results) {
  // Data-driven titles (`… [${route}]`) are read statically as `… [ ]`: match them that way.
  const key = (title) => title.replace(/\[[^\]]*\]$/, '[ ]');
  const tagsByTitle = new Map();
  for (const t of allTests()) {
    tagsByTitle.set(t.title, t.tags);
    if (!tagsByTitle.has(key(t.title))) tagsByTitle.set(key(t.title), t.tags);
  }
  const tests = (results?.runs ?? []).flatMap((run) =>
    (run.tests ?? []).map((t) => {
      const title = t.title.join(' ');
      const tags = tagsByTitle.get(title) ?? tagsByTitle.get(key(title)) ?? [];
      return {
        spec: run.spec?.relative,
        title,
        state: t.state,
        tags,
        attempts: t.attempts?.length ?? 1,
        durationMs: t.attempts?.reduce((sum, a) => sum + (a.duration ?? a.wallClockDuration ?? 0), 0) ?? 0,
        error: firstLine(t.displayError),
        // A known UI difference (docs/FINDINGS.md): tags @known-issue and @F-nn.
        knownIssues: tags.filter((tag) => /^@F-\d+$/i.test(tag)).map((tag) => tag.slice(1).toUpperCase()),
      };
    }),
  );
  const out = {
    run: env.RUN,
    startedAt: results?.startedTestsAt,
    endedAt: results?.endedTestsAt,
    browser: `${results?.browserName ?? 'chrome'} ${results?.browserVersion ?? ''}`.trim(),
    cypress: results?.cypressVersion,
    knownIssuesMode: env.KNOWN_ISSUES,
    tests,
  };
  fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
  const shard = process.env.SPLIT_INDEX != null && process.env.SPLIT ? `-${process.env.SPLIT_INDEX}` : '';
  const file = path.join(ROOT, 'reports', `results${shard}.json`);
  fs.writeFileSync(file, JSON.stringify(out, null, 2));
  log(`results: ${path.relative(ROOT, file)} (${tests.length} tests)`);
}

export function registerTasks(on) {
  on('before:run', async () => {
    assertDev();
    log(`run ${env.RUN} · UI ${env.UI_URL} · API ${env.API_URL}`);
    await warmUp();
  });

  on('after:run', async (results) => {
    const failures = await tearDownRun();
    if (failures.length)
      log(`cleanup left ${failures.length} user(s) behind (make sweep):\n  ${failures.join('\n  ')}`);
    else log('cleanup: every user this run created is deleted');
    if (results && results.runs) writeResults(results);
  });

  on('task', {
    'run:data': () => runData(),
    'user:fresh': (options) => freshUser(options ?? {}),
    'user:signupName': (prefix) => newUsername(prefix ?? 's'),
    /** A refresh token nobody has used yet (fast login, §5.4). */
    'user:refreshToken': (username) => TestUser.find(username).newRefreshToken(),
    'session:revoke': (refreshToken) => revoke(refreshToken).then(() => null),
    arrange: async ({ as, action, args = [] }) => {
      const fn = ACTIONS[action];
      if (!fn) throw new Error(`Unknown arrange action: ${action}`);
      return (await fn(TestUser.find(as), ...args)) ?? null;
    },
    'test:cleanup': async () => {
      const failures = await cleanupTest();
      if (failures.length) log(`test cleanup failed:\n  ${failures.join('\n  ')}`);
      return null;
    },
    /** axe-core's source, injected into the page by cypress/support/a11y.js. */
    'axe:source': () => (axeSource ??= fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')),
    log: (message) => {
      log(message);
      return null;
    },
  });
}
