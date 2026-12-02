/**
 * The run's data and the API arrangements (UI-Test-Design.md §5), browser side. Every call goes
 * through a Cypress task to Node (cypress/tasks), which holds the users and their API sessions:
 * no token or password of an API session ever reaches the page.
 *
 *   data()                      the run data: users, playlists, catalog, placeholders
 *   fresh({ displayName })      a new user for this test (deleted after it)
 *   signupName()                a username for a sign-up through the form (deleted after it)
 *   api.playlist(user, name, …) the §5.3 helpers: playlist, favorite, fill, touch, rename, …
 */
/**
 * Kept on globalThis: the support file and each spec are separate bundles, so a module variable
 * would exist twice. Both run in the same spec frame and share globalThis.
 */
const store = (globalThis.__runlist ??= { data: null });

/** Called by the global `before` hook: the data is created once per run (the first spec). */
export function loadRunData() {
  cy.task('run:data', null, { timeout: 240_000, log: false }).then((d) => {
    store.data = d;
  });
}

/**
 * The run data. Available inside tests and hooks (not while the spec file is being read).
 * `{ run, pw, missingId, missing, q: { known, accent, many, none }, catalog: { t1…t5, tMany },
 *    users: { owner, fan, stranger, editor, viewer }, admin, pl: { private, public, fanned, empty, shared } }`
 */
export function data() {
  if (!store.data) throw new Error('Run data is missing: call data() inside a test or hook.');
  return store.data;
}

/** `fresh`: a new user for this test only. Yields `{ username, displayName, firstName, email, password }`. */
export function fresh({ displayName = 'Sofía López', countryCode } = {}) {
  return cy.task('user:fresh', { displayName, countryCode }, { log: false });
}

/** `fresh2` of the design: a second fresh user, Diego Ramos. */
export const fresh2 = () => fresh({ displayName: 'Diego Ramos' });

/** A username for a sign-up through the form: `t{run}.s<n>`. The account is deleted after the test. */
export function signupName(prefix = 's') {
  return cy.task('user:signupName', prefix, { log: false });
}

const arrange = (user, action, ...args) =>
  cy.task('arrange', { as: user.username ?? user, action, args }, { timeout: 120_000 });

/**
 * The §5.3 helpers. `user` is a user object (or a username); results are the API's JSON, and
 * new playlists carry `id`. Songs are catalog entries (`{ id, name }`) or track IDs.
 */
export const api = {
  /** A private playlist: `{ id, name, … }`. */
  playlist: (user, name, { tracks = [], description } = {}) => arrange(user, 'playlist', name, { tracks, description }),
  favorite: (user, id) => arrange(user, 'favorite', id),
  unfavorite: (user, id) => arrange(user, 'unfavorite', id),
  /** Own playlists `A {run}` … `E {run}` (or `names`), each favorited: the user is at 5 of 5. */
  fiveFavorites: (user, names) => arrange(user, 'fiveFavorites', names),
  /** Top the playlist up to `n` songs (20 = full). */
  fill: (user, id, n) => arrange(user, 'fill', id, n),
  /** A new version under an open page: adds {t5}. */
  touch: (user, id) => arrange(user, 'touch', id),
  rename: (user, id, name) => arrange(user, 'rename', id, name),
  addTracks: (user, id, tracks, position) => arrange(user, 'addTracks', id, tracks, position),
  deletePlaylist: (user, id) => arrange(user, 'deletePlaylist', id),
  /** Top the user up to `n` owned playlists (slow). */
  playlistsUpTo: (user, n, prefix) => arrange(user, 'playlistsUpTo', n, prefix),
  getPlaylist: (user, id) => arrange(user, 'getPlaylist', id),
  tracksOf: (user, id) => arrange(user, 'tracksOf', id),
  ownedPlaylists: (user) => arrange(user, 'ownedPlaylists'),
  favorites: (user) => arrange(user, 'favorites'),
  me: (user) => arrange(user, 'me'),
};

/**
 * Re-reads API state until `predicate(value)` holds (a condition, never a fixed sleep, §4.7):
 * a UI action's request may still be in flight when its toast shows. Fails with `message`.
 *
 *   until(() => api.getPlaylist(me, id), (p) => p.track_count === 3, 'Alpha has 3 songs');
 */
export function until(getter, predicate, message = 'API state', { tries = 40, interval = 250 } = {}) {
  return getter().then((value) => {
    if (predicate(value) || tries <= 1) {
      expect(predicate(value), message).to.eq(true);
      return value;
    }
    // eslint-disable-next-line cypress/no-unnecessary-waiting -- a time window is what this checks (or a poll interval)
    cy.wait(interval, { log: false });
    return until(getter, predicate, message, { tries: tries - 1, interval });
  });
}
