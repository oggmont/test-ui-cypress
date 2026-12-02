// UT-FAV-01 Favorite your own playlist and UT-FAV-02 Unfavorite your own playlist
// (UI-Test-Design.md §11.11, F4, BR-12, D-06, D-10, US-19). A favorite is the API's playlist follow;
// every case runs on fresh users, because favoriting changes visibility.
import { data, fresh, fresh2, api } from '../../support/data.js';
import { toast, alertDialog, textOf } from '../../pages/components.js';
import { playlistPage, playlistNotFound, homePage, profilePage } from '../../pages/screens.js';

const mine = () => `Mine ${data().run}`;
const badgeIs = (text) => playlistPage.badge().should(($b) => expect(textOf($b)).to.eq(text));
const PUBLIC_TOAST = () => `${mine()} is now public and on your profile · 1 of 5`;

/** fresh with own private P (or favorited, with `favorited`); its page open. Yields `{ me, p }`. */
function openMine({ favorited = false } = {}) {
  return fresh().then((me) =>
    api.playlist(me, mine()).then((p) => {
      if (favorited) api.favorite(me, p.id);
      cy.fastLogin(me, `/playlists/${p.id}`);
      playlistPage.heading().should('have.text', mine());
      return cy.wrap({ me, p }, { log: false });
    }),
  );
}

describe('UT-FAV-01 Favorite your own playlist', { tags: '@fav' }, () => {
  it('UT-FAV-01-H1 Makes it public', { tags: ['@p1', '@happy'] }, () => {
    openMine().then(() => {
      playlistPage.favorite().click();
      playlistPage.favorite().should('have.text', 'Favorited').and('have.attr', 'aria-pressed', 'true');
      toast.shouldSay(PUBLIC_TOAST());
      badgeIs('Public playlist · on your profile');
      playlistPage.copyLink().should('not.have.attr', 'aria-disabled');
    });
  });

  it('UT-FAV-01-H2 Others can open it now', { tags: ['@p2', '@happy'] }, () => {
    openMine().then(({ p }) => {
      playlistPage.favorite().click();
      toast.shouldSay(PUBLIC_TOAST());
      cy.clearAllSessionStorage();
      playlistPage.visit(p.id);
      playlistPage.heading().should('have.text', mine());
      cy.findByRole('link', { name: 'Log in' }).should('be.visible');
    });
  });

  it('UT-FAV-01-H3 On Home and my profile', { tags: ['@p2', '@happy'] }, () => {
    openMine().then(({ me }) => {
      playlistPage.favorite().click();
      toast.shouldSay(PUBLIC_TOAST());
      cy.visit('/');
      homePage.favorites.meta(mine()).should('eq', 'by you · 0 songs');
      homePage.count('Your favorites').should(($c) => expect(textOf($c)).to.match(/^1 of 5/));
      profilePage.visit(me.username);
      profilePage.favorites.meta(mine()).should('eq', 'by you · 0 songs');
      profilePage.count().should(($c) => expect(textOf($c)).to.match(/^1 of 5/));
    });
  });

  it('UT-FAV-01-H4 Double click sends one change', { tags: ['@p3', '@happy'] }, () => {
    openMine().then(() => {
      cy.intercept({ method: 'PUT', url: /\/api\/v1\/me\/following\/playlists\/\d+/ }).as('favorite');
      cy.intercept({ method: 'DELETE', url: /\/api\/v1\/me\/following\/playlists\/\d+/ }).as('unfavorite');
      playlistPage.favorite().realClick({ clickCount: 2 });
      playlistPage.favorite().should('have.text', 'Favorited');
      toast.shouldSay(PUBLIC_TOAST());
      cy.wait('@favorite');
      // Exactly one change and one toast, also after the page settles.
      playlistPage.favorite().should('have.text', 'Favorited');
      cy.get('@favorite.all').should('have.length', 1);
      cy.get('@unfavorite.all').should('have.length', 0);
      toast.region().find('li').should('have.length', 1);
    });
  });
});

describe('UT-FAV-02 Unfavorite your own playlist', { tags: '@fav' }, () => {
  it('UT-FAV-02-H1 Nobody else has it: private', { tags: ['@p1', '@happy'] }, () => {
    openMine({ favorited: true }).then(() => {
      playlistPage.favorite().should('have.text', 'Favorited').click();
      cy.findByRole('alertdialog').should('not.exist');
      toast.shouldSay(`${mine()} is now private`);
      toast.undo().should('be.visible');
      badgeIs('Private playlist · only you');
    });
  });

  it('UT-FAV-02-H2 Undo', { tags: ['@p2', '@happy'] }, () => {
    openMine({ favorited: true }).then(() => {
      playlistPage.favorite().click();
      toast.shouldSay(`${mine()} is now private`);
      toast.undo().click();
      toast.shouldSay(PUBLIC_TOAST());
      badgeIs('Public playlist · on your profile');
    });
  });

  it('UT-FAV-02-H3 Private means not found for others', { tags: ['@p2', '@happy'] }, () => {
    openMine({ favorited: true }).then(({ p }) => {
      playlistPage.favorite().click();
      toast.shouldSay(`${mine()} is now private`);
      cy.clearAllSessionStorage();
      playlistPage.visit(p.id);
      playlistNotFound.expect();
    });
  });

  it('UT-FAV-02-H4 Someone else has it: stays public', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) =>
      api.playlist(me, mine()).then((p) => {
        api.favorite(me, p.id);
        fresh2().then((fan2) => api.favorite(fan2, p.id));
        cy.fastLogin(me, `/playlists/${p.id}`);
        playlistPage.favorite().should('have.text', 'Favorited').click();
        alertDialog(new RegExp(`^Remove ${mine()}`)).should('not.exist');
        toast.shouldSay(`${mine()} left your profile. It stays public while 1 person has it as a favorite.`);
        badgeIs("Public playlist · in 1 person's favorites");
      }),
    );
  });
});
