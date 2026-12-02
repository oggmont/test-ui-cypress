/**
 * The run's test data (UI-Test-Design.md §5): the catalog, the read-only fixture users and
 * playlists, and the `fresh` users a single test creates and owns. Node side.
 *
 * Created once per run, on the first `run:data` task, and kept in this process: `cypress run`
 * runs every spec in the same Node process, so all specs share it. Deleted in `after:run`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { env, ROOT } from './env.js';
import { get } from './api.js';
import { TestUser, deleteAll } from './users.js';

const RUN = env.RUN;
export const PW = `Test-pass-${RUN}`;

const state = { ready: null, fresh: 0 };
/** Users the current test created: deleted by the `test:cleanup` task after each test. */
let testUsers = [];

/** §5.5: songs by name, resolved once per run. */
async function resolveCatalog() {
  const album = await get('/artists/the-beatles/albums/abbey-road');
  const tracks = (await get(`/albums/${album.album_id}/tracks`, { query: { limit: 5 } })).items;
  const [t1, t2, t3, t4, t5] = tracks.map((t) => ({ id: t.track_id, name: t.name }));
  if (t1.name !== 'Come Together' || t2.name !== 'Something') {
    throw new Error(`Unexpected catalog: Abbey Road starts with ${t1.name}, ${t2.name}`);
  }
  // {t_many}: distinct songs for full playlists, never one of {t1}…{t5} (the cases add those).
  const fixed = new Set(tracks.map((t) => t.track_id));
  const tMany = [];
  for (let round = 0; tMany.length < 21 && round < 10; round += 1) {
    for (const item of (await get('/tracks/random', { query: { limit: 25 } })).items) {
      if (!fixed.has(item.track_id) && !tMany.includes(item.track_id)) tMany.push(item.track_id);
    }
  }
  let qMany = 'love';
  for (const q of ['love', 'you', 'the']) {
    if ((await get('/tracks', { query: { q, limit: 1 } })).total > 20) {
      qMany = q;
      break;
    }
  }
  return { t1, t2, t3, t4, t5, tMany: tMany.slice(0, 21), qMany };
}

/** §5.2: the run's users and playlists. Read-only for every test. */
async function createRunData() {
  const catalog = await resolveCatalog();
  const t123 = [catalog.t1, catalog.t2, catalog.t3];
  const u = (role) => `t${RUN}.${role}`;

  const owner = await TestUser.signUp({ username: u('owner'), displayName: 'Ana García', countryCode: 'MX' });
  const fan = await TestUser.signUp({ username: u('fan'), displayName: 'Ben Carter' });
  const stranger = await TestUser.signUp({ username: u('stranger'), displayName: 'Kenji Watanabe' });
  const editor = await TestUser.signUp({ username: u('editor'), displayName: 'Diego Ramos' });
  const viewer = await TestUser.signUp({ username: u('viewer'), displayName: 'Sofía López' });

  const plPrivate = await owner.playlist(`Hidden ${RUN}`, { tracks: t123, description: 'Not for sharing.' });
  const plPublic = await owner.playlist(`Shown ${RUN}`, { tracks: t123, description: 'Songs for the drive.' });
  const plFanned = await owner.playlist(`Fanned ${RUN}`, { tracks: [catalog.t1, catalog.t2] });
  const plEmpty = await owner.playlist(`Empty ${RUN}`);
  const plShared = await owner.playlist(`Shared ${RUN}`, { tracks: [catalog.t1] });

  await owner.favorite(plPublic.id);
  await fan.favorite(plPublic.id);
  // Public only through fan: the owner opens it up, fan favorites it, the owner steps back.
  await owner.favorite(plFanned.id);
  await fan.favorite(plFanned.id);
  await owner.unfavorite(plFanned.id);
  await owner.addCollaborator(plShared.id, editor.username, 'editor');
  await owner.addCollaborator(plShared.id, viewer.username, 'viewer');

  const admin =
    env.ADMIN_USERNAME && env.ADMIN_PASSWORD
      ? TestUser.existing({ username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD, displayName: 'admin' })
      : null;

  const pick = (p) => ({ id: p.id, name: p.name });
  const data = {
    run: RUN,
    pw: PW,
    missingId: 999999999,
    missing: `missing-${RUN}`,
    q: { known: 'come together', accent: 'jose jose', many: catalog.qMany, none: `zzqx${RUN}` },
    catalog,
    users: Object.fromEntries(
      Object.entries({ owner, fan, stranger, editor, viewer }).map(([k, v]) => [k, v.toJSON()]),
    ),
    admin: admin && { username: admin.username, displayName: admin.displayName },
    pl: {
      private: pick(plPrivate),
      public: pick(plPublic),
      fanned: pick(plFanned),
      empty: pick(plEmpty),
      shared: pick(plShared),
    },
  };
  writeRunData(data);
  return data;
}

function writeRunData(data) {
  const summary = {
    run: data.run,
    users: Object.fromEntries(Object.entries(data.users).map(([k, v]) => [k, v.username])),
    playlists: data.pl,
    catalog: { ...data.catalog, tMany: data.catalog.tMany.length },
  };
  fs.mkdirSync(path.join(ROOT, 'reports'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, 'reports', 'run-data.json'), JSON.stringify(summary, null, 2));
}

/** The run data, created on the first call. A failure is retried on the next call. */
export function runData() {
  state.ready ??= createRunData().catch((error) => {
    state.ready = null;
    throw error;
  });
  return state.ready;
}

/**
 * `fresh`: a new user for one test, deleted after it. Display name Sofía López unless given;
 * `fresh2` in the design is Diego Ramos.
 */
export async function freshUser({ displayName = 'Sofía López', countryCode } = {}) {
  state.fresh += 1;
  // Tracked for this test's cleanup before the request: see TestUser.signUp.
  const user = await TestUser.signUp({ username: `t${RUN}.f${state.fresh}`, displayName, countryCode }, (u) =>
    testUsers.push(u),
  );
  return user.toJSON();
}

/** A username for a sign-up through the form (not created yet). Deleted after the test if it was. */
export function newUsername(prefix = 's') {
  state.fresh += 1;
  const username = `t${RUN}.${prefix}${state.fresh}`;
  testUsers.push(TestUser.existing({ username, password: PW, displayName: username }));
  return username;
}

/** Delete what the current test created. A 401 on login means it never existed: fine. */
export async function cleanupTest() {
  const users = testUsers;
  testUsers = [];
  const failures = [];
  for (const user of users) {
    try {
      await user.delete();
    } catch (error) {
      if (error.status !== 401) failures.push(`${user.username}: ${error.message}`);
    }
  }
  return failures;
}

/** Delete the fixture users and anything a test left behind (`after:run`). */
export async function tearDownRun() {
  const failures = [...(await cleanupTest()), ...(await deleteAll())];
  state.ready = null;
  return failures;
}
