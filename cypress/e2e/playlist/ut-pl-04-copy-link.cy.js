// UT-PL-04 Copy link (UI-Test-Design.md §11.9, F5, BR-14, US-14). Who: anyone.
// Chrome gets clipboard permission through DevTools; a real (CDP) click gives the page focus,
// which the Clipboard API needs. Without access the app shows the link in the toast instead.
import { data } from '../../support/data.js';
import { toast, guestHeader } from '../../pages/components.js';
import { playlistPage } from '../../pages/screens.js';

describe('UT-PL-04 Copy link', { tags: '@pl' }, () => {
  it("UT-PL-04-H1 Copy a public playlist's link", { tags: ['@p1', '@happy'] }, () => {
    const { users, pl } = data();
    const url = `${Cypress.config('baseUrl')}/playlists/${pl.public.id}`;
    cy.fastLogin(users.stranger, `/playlists/${pl.public.id}`);
    cy.grantClipboard().then((granted) => {
      playlistPage.copyLink().realClick();
      if (granted) {
        toast.shouldSay('Link copied');
        cy.clipboardText().should('eq', url);
      } else {
        toast.shouldSay(`Copy this link: ${url}`);
      }
    });
  });

  it('UT-PL-04-H2 The link works signed out', { tags: ['@p2', '@happy'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.stranger, `/playlists/${pl.public.id}`);
    cy.grantClipboard();
    playlistPage.copyLink().realClick();
    toast.shouldSay(/^(Link copied|Copy this link: .+)$/);
    toast.message().then(($m) => {
      const fromToast = $m.text().match(/https?:\/\/\S+/)?.[0];
      (fromToast ? cy.wrap(fromToast) : cy.clipboardText()).then((url) => {
        // A new session: no session storage, as in another browser.
        cy.clearAllSessionStorage();
        cy.visit(url);
        guestHeader.logIn().should('be.visible');
        playlistPage.heading().should('have.text', pl.public.name);
        playlistPage.songs(pl.public.name).shouldHaveRows(3);
      });
    });
  });

  it("UT-PL-04-F1 Private can't be shared", { tags: ['@p2', '@role'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.owner, `/playlists/${pl.private.id}`);
    playlistPage
      .copyLink()
      .should('have.attr', 'aria-disabled', 'true')
      .and('have.attr', 'title', "Private playlists can't be shared.");
    playlistPage.copyLink().click();
    toast.region().find('li').should('not.exist');
  });
});
