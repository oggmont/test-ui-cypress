// UT-NAV-03 Public routes when signed out (UI-Test-Design.md §11.3). Who: anon.
import { data } from '../../support/data.js';
import { PHONE } from '../../support/viewports.js';
import { guestHeader, absent } from '../../pages/components.js';
import { playlistPage, signupPage, loginPage } from '../../pages/screens.js';

const openPublic = () => {
  playlistPage.visit(data().pl.public.id);
  playlistPage.heading().should('have.text', data().pl.public.name);
};

describe('UT-NAV-03 Public routes when signed out', { tags: '@nav' }, () => {
  it('UT-NAV-03-H1 Guest header on a public page', { tags: ['@p1', '@happy'] }, () => {
    openPublic();
    guestHeader.logo().should('be.visible');
    guestHeader.logIn().should('be.visible');
    guestHeader.signUp().should('be.visible');
    absent('navigation', 'Main');
    absent('button', 'New playlist');
    absent('navigation', 'Tabs');
    // Also at phone width: still no tab bar.
    cy.viewport(PHONE.viewportWidth, PHONE.viewportHeight);
    guestHeader.logIn().should('be.visible');
    absent('navigation', 'Tabs');
  });

  it('UT-NAV-03-H2 Guest header links', { tags: ['@p2', '@happy'] }, () => {
    openPublic();
    guestHeader.signUp().click();
    cy.atPath('/signup');
    signupPage.heading().should('be.visible');
  });

  it('UT-NAV-03-H3 Logo goes to Login', { tags: ['@p2', '@happy'] }, () => {
    openPublic();
    guestHeader.logo().click();
    cy.atPath('/login');
    loginPage.heading().should('be.visible');
  });
});
