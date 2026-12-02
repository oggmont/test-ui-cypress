// UT-NAV-01 Header navigation (UI-Test-Design.md §11.3). Who: fresh · Start: /
import { fresh } from '../../support/data.js';
import { header } from '../../pages/components.js';
import { homePage, songsPage, discoverPage, profilePage } from '../../pages/screens.js';

const NAV = [
  ['Songs', '/songs'],
  ['Discover', '/discover'],
  ['Home', '/'],
];

describe('UT-NAV-01 Header navigation', { tags: '@nav' }, () => {
  it('UT-NAV-01-H1 Nav links', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      for (const [name, path] of NAV) {
        header.navLink(name).click();
        cy.atPath(path);
        header.navLink(name).should('have.attr', 'aria-current', 'page');
        for (const [other] of NAV.filter(([n]) => n !== name)) {
          header.navLink(other).should('not.have.attr', 'aria-current');
        }
      }
    });
  });

  it('UT-NAV-01-H2 Logo goes Home', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      discoverPage.heading().should('be.visible');
      header.logo().click();
      cy.atPath('/');
    });
  });

  it('UT-NAV-01-H3 My profile', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      header.myProfile();
      cy.atPath(`/u/${me.username}`);
      profilePage.heading().should('have.text', me.displayName);
    });
  });

  it('UT-NAV-01-H4 /me redirects', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/me');
      cy.atPath(`/u/${me.username}`);
    });
  });

  it('UT-NAV-01-H5 Back and Forward', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.greeting().should('be.visible');
      header.navLink('Songs').click();
      songsPage.heading().should('be.visible');
      header.navLink('Discover').click();
      discoverPage.heading().should('be.visible');
      cy.go('back');
      cy.atPath('/songs');
      songsPage.heading().should('be.visible');
      cy.go('back');
      cy.atPath('/');
      homePage.greeting().should('be.visible');
      cy.go('forward');
      cy.atPath('/songs');
      songsPage.heading().should('be.visible');
    });
  });

  it('UT-NAV-01-H6 Skip link', { tags: ['@p3', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.greeting().should('be.visible');
      cy.realPress('Tab');
      cy.focused().should('have.text', 'Skip to content');
      cy.realPress('Enter');
      cy.focused().should('have.prop', 'tagName', 'MAIN');
    });
  });
});
