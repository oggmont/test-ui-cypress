/**
 * Network failures for the R cases (`intercept`) and canned answers for the `mock` cases
 * (UI-Test-Design.md §8). Both use cy.intercept, which lives for one test and survives reloads.
 *
 *   const songs = block({ pathname: '/api/v1/tracks/random' });  // status 0 in the app
 *   …
 *   songs.unblock();                                             // requests go through again
 *
 *   mockJson({ method: 'GET', pathname: '/api/v1/playlists/random' }, EMPTY_PAGE(4));
 *
 * A block matches every method unless the matcher says one, so block a write's URL only after
 * the page has loaded (or pass `method`).
 */

/** The app's API paths, as cy.intercept route matchers. */
export const API = '/api/v1';

/**
 * Fail matching requests at the network level until `unblock()`: the request is destroyed, so
 * the app's fetch rejects (status 0, "can't reach the server"), as with a dropped connection.
 */
export function block(matcher, alias = 'blocked') {
  const state = { on: true, hits: 0 };
  cy.intercept(matcher, (req) => {
    if (!state.on) return;
    state.hits += 1;
    req.destroy();
  }).as(alias);
  return {
    state,
    unblock: () =>
      cy.then(() => {
        state.on = false;
      }),
  };
}

/** Answer matching requests with JSON (status 200 unless given). `times` limits it to n requests. */
export function mockJson(matcher, body, { statusCode = 200, times, alias = 'mocked' } = {}) {
  return cy.intercept({ ...matcher, ...(times ? { times } : {}) }, { statusCode, body }).as(alias);
}

/** Answer matching requests with a server error and the API's error envelope. */
export function mockFailure(matcher, statusCode = 503) {
  return mockJson(matcher, { error: { code: 'unavailable', message: 'Service unavailable' } }, { statusCode });
}

/** An empty page of the API's paginated lists. */
export const EMPTY_PAGE = (limit) => ({ items: [], limit, offset: 0, total: 0 });
