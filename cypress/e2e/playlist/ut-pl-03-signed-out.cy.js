// UT-PL-03 Playlist page signed out (UI-Test-Design.md §11.9, US-13). Who: anon · Start: /playlists/{pl_public}
import { data, fresh } from '../../support/data.js';
import { guestHeader, loginPrompt, textOf } from '../../pages/components.js';
import { playlistPage, playlistNotFound, loginPage } from '../../pages/screens.js';

const openPublic = () => {
  playlistPage.visit(data().pl.public.id);
  playlistPage.heading().should('have.text', data().pl.public.name);
};

describe('UT-PL-03 Playlist page signed out', { tags: '@pl' }, () => {
  it('UT-PL-03-H1 A shared link works', { tags: ['@p1', '@happy'] }, () => {
    openPublic();
    guestHeader.logIn().should('be.visible');
    playlistPage.badge().should(($b) => expect(textOf($b)).to.eq('Playlist'));
    playlistPage.songs(data().pl.public.name).shouldHaveRows(3);
    playlistPage.favorite().should('have.text', 'Favorite');
    playlistPage.copyLink().should('be.visible');
  });

  it('UT-PL-03-F1 No signed-in actions', { tags: ['@p2', '@role'] }, () => {
    openPublic();
    playlistPage.songs(data().pl.public.name).shouldHaveRows(3);
    cy.findByRole('button', { name: /^Add .+ to a playlist$/ }).should('not.exist');
    cy.findByRole('button', { name: 'Edit details' }).should('not.exist');
    cy.findByRole('button', { name: /^More for / }).should('not.exist');
  });

  it('UT-PL-03-U1 Favorite asks to log in', { tags: ['@p2', '@unauth'] }, () => {
    openPublic();
    playlistPage.favorite().click();
    loginPrompt.dialog().should('contain.text', 'Favorites appear on your profile. You can keep up to 5.');
    loginPrompt.signUp().should('be.visible');
    loginPrompt.logIn().should('be.visible');
  });

  it('UT-PL-03-U2 Log in comes back here', { tags: ['@p2', '@unauth', '@known-issue', '@F-02'] }, () => {
    const { pl } = data();
    fresh().then((me) => {
      openPublic();
      playlistPage.favorite().click();
      loginPrompt.logIn().click();
      cy.atPath('/login');
      // The design: the dialog is gone and the Login form is usable (F-02: it stays open on top).
      loginPrompt.dialog().should('not.exist');
      loginPage.logIn(me.username, me.password);
      cy.atPath(`/playlists/${pl.public.id}`);
      playlistPage.favorite().should('have.attr', 'aria-pressed', 'false');
    });
  });

  it('UT-PL-03-U3 Close the dialog', { tags: ['@p2', '@unauth'] }, () => {
    openPublic();
    playlistPage.favorite().click();
    loginPrompt.dialog().should('be.visible');
    cy.realPress('Escape');
    loginPrompt.dialog().should('not.exist');
    playlistPage.favorite().should('have.attr', 'aria-pressed', 'false');
  });

  it('UT-PL-03-N1 Private', { tags: ['@p2', '@notfound'] }, () => {
    playlistPage.visit(data().pl.private.id);
    playlistNotFound.expect();
    cy.findByRole('link', { name: 'Go to Home' }).should('not.exist');
  });
});
