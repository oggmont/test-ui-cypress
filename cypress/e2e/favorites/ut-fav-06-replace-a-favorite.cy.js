// UT-FAV-06 Replace a favorite (sixth) (UI-Test-Design.md §11.11, F4, BR-04, D-07, US-12).
// Who: fresh with five_favorites (own A {run} … E {run}) and a sixth own playlist F {run} · Start: /playlists/{F}
import { data, fresh, fresh2, api } from '../../support/data.js';
import { toast, replaceDialog, textOf } from '../../pages/components.js';
import { playlistPage, homePage, discoverPage } from '../../pages/screens.js';

const L = (letter) => `${letter} ${data().run}`;
const FOLLOWING = { url: /\/api\/v1\/me\/following\/playlists\/\d+/ };

/** fresh at 5 of 5 with own F; F's page open. Yields `{ me, f }`. */
function arrange() {
  return fresh().then((me) => {
    api.fiveFavorites(me);
    return api.playlist(me, L('F')).then((f) => {
      cy.fastLogin(me, `/playlists/${f.id}`);
      playlistPage.heading().should('have.text', L('F'));
      return cy.wrap({ me, f }, { log: false });
    });
  });
}

const openDialog = () => {
  playlistPage.favorite().click();
  replaceDialog.dialog().should('be.visible');
};

describe('UT-FAV-06 Replace a favorite', { tags: '@fav' }, () => {
  it('UT-FAV-06-H1 The dialog', { tags: ['@p1', '@happy'] }, () => {
    arrange().then(() => {
      openDialog();
      replaceDialog
        .dialog()
        .should(($d) => expect(textOf($d)).to.contain(`You can have 5. Pick one to replace with ${L('F')}.`));
      replaceDialog.group().findAllByRole('radio').should('have.length', 5);
      replaceDialog.options().should(
        'deep.eq',
        ['A', 'B', 'C', 'D', 'E'].map((l) => ({ name: L(l), meta: 'by you · becomes private' })),
      );
      replaceDialog.replace().should('be.disabled');
    });
  });

  it('UT-FAV-06-H2 Replace', { tags: ['@p2', '@happy'] }, () => {
    arrange().then(() => {
      openDialog();
      replaceDialog.pick(L('A'));
      replaceDialog.replace().click();
      toast.shouldSay(`Replaced ${L('A')} with ${L('F')} · ${L('A')} is now private`);
      playlistPage.favorite().should('have.text', 'Favorited');
      cy.visit('/');
      homePage.favorites.names().should('deep.eq', ['B', 'C', 'D', 'E', 'F'].map(L));
    });
  });

  it('UT-FAV-06-H3 What each row says', { tags: ['@p2', '@happy'] }, () => {
    // fresh2 (Diego Ramos) also has B; fresh's fifth favorite is Z, owned by fresh2 and kept only by fresh.
    fresh2().then((diego) =>
      fresh().then((me) => {
        api.fiveFavorites(me, ['A', 'B', 'C', 'D'].map(L));
        api.ownedPlaylists(me).then((own) => api.favorite(diego, own.find((p) => p.name === L('B')).playlist_id));
        api.playlist(diego, L('Z')).then((z) => {
          api.favorite(diego, z.id);
          api.favorite(me, z.id);
          api.unfavorite(diego, z.id);
        });
        api.playlist(me, L('F')).then((f) => {
          cy.fastLogin(me, `/playlists/${f.id}`);
          openDialog();
          replaceDialog.options().should((options) => {
            const meta = Object.fromEntries(options.map((o) => [o.name, o.meta]));
            expect(meta[L('B')]).to.eq('by you · stays public · 1 other has it');
            expect(meta[L('Z')]).to.eq("by Diego Ramos · becomes private · you can't open it again");
          });
        });
      }),
    );
  });

  it('UT-FAV-06-H4 From a Discover card', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      api.fiveFavorites(me);
      cy.fastLogin(me, '/discover');
      discoverPage.grid
        .cards()
        .should('not.be.empty')
        .then(([card]) => {
          discoverPage.grid.heart(card.name).click();
          replaceDialog
            .dialog()
            .should(($d) => expect(textOf($d)).to.contain(`Pick one to replace with ${card.name}.`));
        });
    });
  });

  /** Close the dialog with `close`: nothing changes and no request is made. */
  const closesWithoutChange = (close) =>
    arrange().then(({ me }) => {
      cy.intercept({ method: 'PUT', ...FOLLOWING }).as('put');
      cy.intercept({ method: 'DELETE', ...FOLLOWING }).as('delete');
      openDialog();
      close();
      replaceDialog.dialog().should('not.exist');
      playlistPage.favorite().should('have.text', 'Favorite');
      cy.get('@put.all').should('have.length', 0);
      cy.get('@delete.all').should('have.length', 0);
      api
        .favorites(me)
        .should((favs) => expect(favs.map((p) => p.name).sort()).to.deep.eq(['A', 'B', 'C', 'D', 'E'].map(L)));
    });

  it('UT-FAV-06-E1 Cancel', { tags: ['@p2', '@empty'] }, () => {
    closesWithoutChange(() => replaceDialog.cancel().click());
  });

  it('UT-FAV-06-E2 Esc', { tags: ['@p2', '@empty'] }, () => {
    closesWithoutChange(() => cy.realPress('Escape'));
  });

  it('UT-FAV-06-L1 Fifth made elsewhere', { tags: ['@p3', '@limit'] }, () => {
    fresh().then((me) => {
      api.fiveFavorites(me, ['A', 'B', 'C', 'D'].map(L));
      api.playlist(me, L('E')).then((e) =>
        api.playlist(me, L('F')).then((f) => {
          cy.fastLogin(me, `/playlists/${f.id}`);
          playlistPage.heading().should('have.text', L('F'));
          api.favorite(me, e.id);
          playlistPage.favorite().click();
          replaceDialog.dialog().should('be.visible');
        }),
      );
    });
  });
});
