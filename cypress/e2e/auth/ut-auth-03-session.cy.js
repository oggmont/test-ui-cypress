// UT-AUTH-03 Session: reload, new tab, ended session (UI-Test-Design.md §11.1, D-11).
// Who: fresh · Start: /songs
import { fresh } from '../../support/data.js';
import { block } from '../../support/network.js';
import { REFRESH_KEY } from '../../support/session.js';
import { header } from '../../pages/components.js';
import { loginPage, songsPage } from '../../pages/screens.js';

describe('UT-AUTH-03 Session', { tags: '@auth' }, () => {
  it('UT-AUTH-03-H1 Reload keeps you signed in', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.heading().should('be.visible');
      cy.reload();
      cy.atPath('/songs');
      header.accountMenu().should('be.visible');
    });
  });

  it('UT-AUTH-03-H2 No tokens in localStorage', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      loginPage.visit();
      loginPage.logIn(me.username, me.password);
      cy.atPath('/');
      header.accountMenu().should('be.visible');
      cy.window().then((win) => {
        const local = Object.keys(win.localStorage);
        expect(
          local.filter((k) => /token/i.test(k)),
          'localStorage keys with "token"',
        ).to.be.empty;
        const session = Object.keys(win.sessionStorage).filter((k) => /token/i.test(k));
        expect(session, 'sessionStorage token keys').to.deep.eq([REFRESH_KEY]);
      });
    });
  });

  it('UT-AUTH-03-U1 A new tab starts signed out', { tags: ['@p2', '@unauth'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.heading().should('be.visible');
      // A real new tab of the same browser (Chrome DevTools): its own, empty sessionStorage.
      cy.pathInNewTab(`${Cypress.config('baseUrl')}/`, { settle: (path) => path === '/login' }).should('eq', '/login');
      cy.atPath('/songs');
      header.accountMenu().should('be.visible');
    });
  });

  it('UT-AUTH-03-U2 Ended session', { tags: ['@p2', '@unauth'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.heading().should('be.visible');
      cy.setRefreshToken('bogus');
      cy.reload();
      cy.atPath('/login');
    });
  });

  it('UT-AUTH-03-U3 Session ends while you work', { tags: ['@p2', '@unauth'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.heading().should('be.visible');
      cy.refreshToken().then((token) => cy.task('session:revoke', token));
      cy.reload();
      cy.atPath('/login');
      loginPage.logIn(me.username, me.password);
      cy.atPath('/songs');
    });
  });

  it('UT-AUTH-03-R1 Session check fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.heading().should('be.visible');
      const session = block({ method: 'GET', pathname: '/api/v1/me' });
      cy.reload();
      cy.findByRole('alert').should('contain.text', "We couldn't check your session.");
      session.unblock();
      cy.findByRole('alert').findByRole('button', { name: 'Try again' }).click();
      cy.atPath('/songs');
      songsPage.heading().should('be.visible');
    });
  });
});
