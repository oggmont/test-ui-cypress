// UT-NAV-04 Unknown route (UI-Test-Design.md §11.3). Who: anyone.
import { fresh } from '../../support/data.js';
import { guestHeader, header } from '../../pages/components.js';
import { notFoundPage } from '../../pages/screens.js';

describe('UT-NAV-04 Unknown route', { tags: '@nav' }, () => {
  it('UT-NAV-04-N1 Signed in', { tags: ['@p2', '@notfound'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/nothing-here');
      notFoundPage.expect();
      header.accountMenu().should('be.visible');
      notFoundPage.goHome().click();
      cy.atPath('/');
    });
  });

  it('UT-NAV-04-N2 Signed out', { tags: ['@p2', '@notfound'] }, () => {
    cy.visit('/nothing-here');
    notFoundPage.expect();
    guestHeader.logIn().should('be.visible');
    notFoundPage.goHome().click();
    cy.atPath('/login');
  });

  it('UT-NAV-04-N3 Deep unknown path', { tags: ['@p2', '@notfound'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/playlists/1/extra');
      notFoundPage.expect();
    });
  });
});
