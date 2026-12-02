/**
 * Custom commands. Chrome DevTools (CDP) is available because the suite runs on Chrome only.
 *
 *   cy.fastLogin(user, path)   sign in through the API and open `path` (§5.4)
 *   cy.atPath(path)            the URL's path + query is `path` (string, or RegExp), retried
 *   cy.refreshToken()          sessionStorage['runlist.refresh_token']
 *   cy.cdp(command, params)    one Chrome DevTools Protocol command
 *   cy.grantClipboard()        clipboard permission for the app's origin (UT-PL-04)
 *   cy.pathInNewTab(url)       open a URL in a new tab, return its settled path, close it
 */
import { REFRESH_KEY } from './session.js';

/**
 * Sign the browser in as `user` and open `path` (UI-Test-Design.md §5.4). A new refresh token
 * every time: they are single use, and the API revokes the whole session when one is replayed.
 * The token is set before the app's own code runs, so the app starts signed in.
 * `base` opens another dev origin (the production image) instead of UI_URL.
 */
Cypress.Commands.add('fastLogin', (user, path = '/', { base } = {}) => {
  cy.task('user:refreshToken', user.username, { log: false }).then((token) => {
    Cypress.log({ name: 'fastLogin', message: `${user.username} → ${path}` });
    cy.visit(`${base ?? ''}${path}`, {
      log: false,
      onBeforeLoad: (win) => win.sessionStorage.setItem(REFRESH_KEY, token),
    });
  });
});

/** The URL's path and query, e.g. `/songs?q=come+together`. */
Cypress.Commands.add('urlPath', () => cy.location({ log: false }).then((l) => `${l.pathname}${l.search}`));

/**
 * Waits until the path + query equals `path` (or matches it, for a RegExp). Up to 20 s by
 * default: a URL often changes only after the API answered, and a login or sign-up hashes a
 * password (slow on a cold API, UT-X-05).
 */
Cypress.Commands.add('atPath', (path, options = {}) => {
  Cypress.log({ name: 'atPath', message: String(path) });
  return cy.location({ log: false, timeout: 20_000, ...options }).should((l) => {
    const actual = `${l.pathname}${l.search}`;
    if (path instanceof RegExp) expect(actual, 'URL path').to.match(path);
    else expect(actual, 'URL path').to.eq(path);
  });
});

Cypress.Commands.add('refreshToken', () =>
  cy.window({ log: false }).then((win) => win.sessionStorage.getItem(REFRESH_KEY)),
);

Cypress.Commands.add('setRefreshToken', (value) =>
  cy.window({ log: false }).then((win) => win.sessionStorage.setItem(REFRESH_KEY, value)),
);

Cypress.Commands.add('cdp', (command, params = {}) =>
  cy.then(() => Cypress.automation('remote:debugger:protocol', { command, params })),
);

/** Clipboard permission for the app's origin. Yields false when Chrome refuses it. */
Cypress.Commands.add('grantClipboard', () =>
  cy.then(() =>
    Cypress.automation('remote:debugger:protocol', {
      command: 'Browser.grantPermissions',
      params: {
        origin: new URL(Cypress.config('baseUrl')).origin,
        permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
      },
    }).then(
      () => true,
      () => false,
    ),
  ),
);

/** The text on the clipboard (needs grantClipboard and a focused page: a real click gives focus). */
Cypress.Commands.add('clipboardText', () =>
  cy.window({ log: false }).then((win) => win.navigator.clipboard.readText()),
);

/**
 * Open `url` in a new tab of the same browser (its own sessionStorage, as a person's new tab),
 * wait until its path settles (`settle(path)` is true), close it and yield the path.
 */
Cypress.Commands.add('pathInNewTab', (url, { settle = (p) => p !== '/', timeout = 20_000 } = {}) => {
  const cdp = (command, params = {}) => Cypress.automation('remote:debugger:protocol', { command, params });
  return cy.then({ timeout: timeout + 5_000 }, async () => {
    const { targetId } = await cdp('Target.createTarget', { url, newWindow: false, background: true });
    try {
      const until = Date.now() + timeout;
      let path = '';
      while (Date.now() < until) {
        const { targetInfos } = await cdp('Target.getTargets');
        const tab = targetInfos.find((t) => t.targetId === targetId);
        path = tab ? `${new URL(tab.url).pathname}${new URL(tab.url).search}` : '';
        if (tab && tab.title && settle(path)) break;
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      return path;
    } finally {
      await cdp('Target.closeTarget', { targetId }).catch(() => {});
    }
  });
});

/** Reload the page and wait for the app to answer again. */
Cypress.Commands.add('reloadApp', () => cy.reload({ log: true }));

/**
 * Retry-able reads (Cypress queries): unlike `.then()`, a query re-runs, together with the
 * queries before it, until the assertion after it passes. Page objects use them to turn
 * elements into data (titles, card names, statuses) that assertions can retry on.
 *
 *   rows.mapTo((row) => row.textContent)   an array, one value per element (or array item)
 *   link.derive(($a) => $a.attr('title'))  one value from the whole subject
 */
Cypress.Commands.addQuery('mapTo', (fn) => (subject) => Array.from(subject ?? []).map(fn));
Cypress.Commands.addQuery('derive', (fn) => (subject) => fn(subject));
