// UT-FAV-03 Favorite someone else's playlist and UT-FAV-04 Unfavorite someone else's playlist
// (UI-Test-Design.md §11.11, F4, BR-05, D-10, US-11). Who: fresh.
import { data, fresh, fresh2, api } from '../../support/data.js';
import { toast, CardList, section } from '../../pages/components.js';
import { playlistPage, playlistNotFound, homePage } from '../../pages/screens.js';

const shown = () => data().pl.public.name;
const ADDED = () => `Added ${shown()} to favorites · 1 of 5`;

describe("UT-FAV-03 Favorite someone else's playlist", { tags: '@fav' }, () => {
  it('UT-FAV-03-H1 Favorite', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, `/playlists/${data().pl.public.id}`);
      playlistPage.favorite().should('have.text', 'Favorite').click();
      playlistPage.favorite().should('have.text', 'Favorited').and('have.attr', 'aria-pressed', 'true');
      toast.shouldSay(ADDED());
    });
  });

  it('UT-FAV-03-H2 On my Home', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, `/playlists/${data().pl.public.id}`);
      playlistPage.favorite().click();
      toast.shouldSay(ADDED());
      cy.visit('/');
      homePage.favorites.meta(shown()).should('eq', 'by Ana García · 3 songs');
    });
  });

  it("UT-FAV-03-H3 From someone's profile", { tags: ['@p2', '@happy'] }, () => {
    const { users } = data();
    const theirs = new CardList('Favorite playlists', () => section('Favorite playlists'));
    fresh().then((me) => {
      cy.fastLogin(me, `/u/${users.fan.username}`);
      theirs.heart(shown()).should('have.attr', 'aria-pressed', 'false').click();
      theirs.heart(shown()).should('have.attr', 'aria-pressed', 'true');
      toast.shouldSay(ADDED());
    });
  });

  it('UT-FAV-03-N1 Became private before the click', { tags: ['@p2', '@notfound'] }, () => {
    const name = `Fleeting ${data().run}`;
    fresh2().then((other) =>
      api.playlist(other, name).then((p) => {
        api.favorite(other, p.id);
        fresh().then((me) => {
          cy.fastLogin(me, `/playlists/${p.id}`);
          playlistPage.heading().should('have.text', name);
          api.unfavorite(other, p.id);
          playlistPage.favorite().click();
          toast.shouldSay('That playlist is no longer public.');
          playlistNotFound.expect();
        });
      }),
    );
  });
});

describe("UT-FAV-04 Unfavorite someone else's playlist", { tags: '@fav' }, () => {
  /** fresh has pl_public as a favorite (owner and fan still have it too). */
  const openFavorited = () =>
    fresh().then((me) => {
      api.favorite(me, data().pl.public.id);
      cy.fastLogin(me, `/playlists/${data().pl.public.id}`);
      playlistPage.favorite().should('have.text', 'Favorited');
    });

  it('UT-FAV-04-H1 Unfavorite', { tags: ['@p1', '@happy'] }, () => {
    openFavorited().then(() => {
      playlistPage.favorite().click();
      cy.findByRole('alertdialog').should('not.exist');
      toast.shouldSay(`Removed ${shown()} from favorites`);
      toast.undo().should('be.visible');
      playlistPage.favorite().should('have.text', 'Favorite').and('have.attr', 'aria-pressed', 'false');
      cy.atPath(`/playlists/${data().pl.public.id}`);
    });
  });

  it('UT-FAV-04-H2 Undo', { tags: ['@p2', '@happy'] }, () => {
    openFavorited().then(() => {
      playlistPage.favorite().click();
      toast.shouldSay(`Removed ${shown()} from favorites`);
      toast.undo().click();
      playlistPage.favorite().should('have.text', 'Favorited');
      toast.shouldSay(ADDED());
    });
  });
});
