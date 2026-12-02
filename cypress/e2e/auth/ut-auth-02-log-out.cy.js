// UT-AUTH-02 Log out (UI-Test-Design.md §11.1). Who: fresh · Start: /
import { fresh } from '../../support/data.js';
import { PHONE } from '../../support/viewports.js';
import { REFRESH_KEY } from '../../support/session.js';
import { header, tabBar, textOf } from '../../pages/components.js';
import { loginPage, profilePage } from '../../pages/screens.js';

describe('UT-AUTH-02 Log out', { tags: '@auth' }, () => {
  it('UT-AUTH-02-H1 Log out from the account menu', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      header.logOut();
      cy.atPath('/login');
      cy.window().its('sessionStorage').invoke('getItem', REFRESH_KEY).should('be.null');
    });
  });

  it('UT-AUTH-02-H2 The account menu says who you are', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      header.openAccountMenu().should(($menu) => {
        const text = textOf($menu);
        expect(text).to.contain(me.displayName);
        expect(text).to.contain(`@${me.username}`);
      });
    });
  });

  it('UT-AUTH-02-H3 Back after logging out', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      // A signed-in page in this tab's history: Home, then Songs (Cypress starts at about:blank).
      cy.fastLogin(me, '/');
      header.navLink('Songs').click();
      cy.atPath('/songs');
      header.logOut();
      cy.atPath('/login');
      cy.go('back');
      cy.atPath('/login');
      loginPage.heading().should('be.visible');
    });
  });

  it('UT-AUTH-02-H4 Log out on a phone', { tags: ['@p2', '@happy', '@phone'], ...PHONE }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      tabBar.tab('Me').click();
      cy.atPath(`/u/${me.username}`);
      profilePage.logOut().click();
      cy.atPath('/login');
    });
  });

  it("UT-AUTH-02-U1 The old session can't be used", { tags: ['@p2', '@unauth'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      header.accountMenu().should('be.visible');
      // The token the app holds now (it rotated on start), kept before logging out.
      cy.refreshToken().then((token) => {
        expect(token, 'refresh token in sessionStorage').to.be.a('string').and.not.be.empty;
        header.logOut();
        cy.atPath('/login');
        cy.setRefreshToken(token);
        cy.visit('/');
        cy.atPath('/login');
      });
    });
  });
});
