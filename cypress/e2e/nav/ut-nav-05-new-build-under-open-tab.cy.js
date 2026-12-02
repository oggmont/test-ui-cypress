// UT-NAV-05 A new build under an open tab (UI-Test-Design.md §11.3). prodimage, mock, P3.
// After a deploy, a tab opened on the old build asks for code chunks that no longer exist; the app
// reloads once at the page being opened. Runs on the production image (PROD_IMAGE_URL, :8082).
import { fresh } from '../../support/data.js';
import { header } from '../../pages/components.js';
import { songsPage } from '../../pages/screens.js';

const SONGS_CHUNK = /\/assets\/SongsPage-[^/]+\.js/;

// F-07: with the chunk really gone, the build reloads in a loop, and Cypress reports each reload
// past its redirection limit as an error of the app, even during the cleanup hooks. The test
// itself still fails on its assertions; this only keeps the loop from failing the hooks too.
Cypress.on('uncaught:exception', (error) =>
  /redirected to .* more than \d+ times/.test(error.message) ? false : undefined,
);

/** Counts full page loads of the app from now on (queued: starts after the commands before it). */
const countLoads = () => {
  const loads = { n: 0 };
  cy.then(() => {
    cy.on('window:load', () => {
      loads.n += 1;
    });
  });
  return loads;
};

describe('UT-NAV-05 A new build under an open tab', { tags: ['@nav', '@prodimage'] }, () => {
  it('UT-NAV-05-H1 Reload once and continue', { tags: ['@p3', '@happy', '@mock'] }, () => {
    const prod = Cypress.expose('PROD_IMAGE_URL');
    // nginx caches hashed chunks for a long time, and test isolation doesn't clear Chrome's HTTP
    // cache: without this, a chunk an earlier test loaded never reaches the network (or the mock).
    cy.cdp('Network.clearBrowserCache');
    fresh().then((me) => {
      cy.intercept({ method: 'GET', url: SONGS_CHUNK, times: 1 }, { statusCode: 404, body: 'Not found' }).as('gone');
      cy.fastLogin(me, '/', { base: prod });
      header.accountMenu().should('be.visible');
      const loads = countLoads();
      header.navLink('Songs').click();
      cy.wait('@gone');
      cy.atPath('/songs');
      songsPage.heading().should('be.visible');
      header.accountMenu().should('be.visible');
      cy.wrap(loads).its('n').should('eq', 1);
    });
  });

  it('UT-NAV-05-N1 No reload loop', { tags: ['@p3', '@notfound', '@mock', '@known-issue', '@F-07'] }, () => {
    const prod = Cypress.expose('PROD_IMAGE_URL');
    // nginx caches hashed chunks for a long time, and test isolation doesn't clear Chrome's HTTP
    // cache: without this, a chunk an earlier test loaded never reaches the network (or the mock).
    cy.cdp('Network.clearBrowserCache');
    fresh().then((me) => {
      cy.intercept({ method: 'GET', url: SONGS_CHUNK }, { statusCode: 404, body: 'Not found' }).as('gone');
      cy.fastLogin(me, '/', { base: prod });
      header.accountMenu().should('be.visible');
      const loads = countLoads();
      header.navLink('Songs').click();
      cy.contains('Something went wrong').should('be.visible');
      cy.contains('Reload the page, or start from Home.').should('be.visible');
      cy.findByRole('link', { name: 'Go to Home' }).should('be.visible');
      cy.wrap(loads).its('n').should('eq', 1);
      // "No further reloads within 10 s": a time window is the assertion itself.
      // eslint-disable-next-line cypress/no-unnecessary-waiting -- a time window is what this checks (or a poll interval)
      cy.wait(10_000);
      cy.wrap(loads).its('n').should('eq', 1);
    });
  });
});
