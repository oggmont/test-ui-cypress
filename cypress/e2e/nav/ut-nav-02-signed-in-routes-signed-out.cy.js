// UT-NAV-02 Signed-in routes when signed out (UI-Test-Design.md §11.3). Who: anon.
// Data-driven over /, /songs, /discover, /me.
import { fresh } from '../../support/data.js';
import { loginPage } from '../../pages/screens.js';

const ROUTES = ['/', '/songs', '/discover', '/me'];

describe('UT-NAV-02 Signed-in routes when signed out', { tags: '@nav' }, () => {
  for (const route of ROUTES) {
    it(`UT-NAV-02-U1 Redirect to Login [${route}]`, { tags: ['@p2', '@unauth'] }, () => {
      cy.visit(route);
      cy.atPath('/login');
      loginPage.heading().should('be.visible');
    });

    it(`UT-NAV-02-H1 Back to the route after login [${route}]`, { tags: ['@p1', '@happy'] }, () => {
      fresh().then((me) => {
        cy.visit(route);
        cy.atPath('/login');
        loginPage.logIn(me.username, me.password);
        cy.atPath(route === '/me' ? `/u/${me.username}` : route);
      });
    });
  }
});
