// UT-FAV-05 Last favorite (UI-Test-Design.md §11.11, BR-13, US-20).
// Who: fresh, the only person with P = Solo {run} as a favorite. P is owned by fresh2 (Diego
// Ramos), who favorited it, then unfavorited it after fresh favorited it. Start: /playlists/{P}
import { data, fresh, fresh2, api } from '../../support/data.js';
import { toast, alertDialog, textOf } from '../../pages/components.js';
import { playlistPage, playlistNotFound, homePage } from '../../pages/screens.js';

const solo = () => `Solo ${data().run}`;
const confirm = () => alertDialog(`Remove ${solo()} from favorites?`);

/** Arranges the case; yields `{ me, p }`. Opens `start` (default: P's page). */
function arrange(start) {
  return fresh2().then((diego) =>
    api.playlist(diego, solo()).then((p) => {
      api.favorite(diego, p.id);
      return fresh().then((me) => {
        api.favorite(me, p.id);
        api.unfavorite(diego, p.id);
        cy.fastLogin(me, start ?? `/playlists/${p.id}`);
        return cy.wrap({ me, p }, { log: false });
      });
    }),
  );
}

describe('UT-FAV-05 Last favorite', { tags: '@fav' }, () => {
  it('UT-FAV-05-H1 Asks first', { tags: ['@p1', '@happy'] }, () => {
    arrange().then(() => {
      playlistPage.favorite().should('have.text', 'Favorited').click();
      confirm().should(($d) =>
        expect(textOf($d)).to.contain(
          "You're the only one who has it, so it becomes private and only Diego Ramos will be able to open it.",
        ),
      );
      confirm().findByRole('button', { name: 'Cancel' }).should('be.visible');
      confirm().findByRole('button', { name: 'Remove' }).should('be.visible');
    });
  });

  it('UT-FAV-05-H2 Remove', { tags: ['@p2', '@happy'] }, () => {
    arrange().then(() => {
      playlistPage.favorite().click();
      confirm().findByRole('button', { name: 'Remove' }).click();
      toast.shouldSay(`Removed ${solo()} from favorites. It's now private.`);
      toast.shouldHaveNoUndo();
      cy.atPath('/');
    });
  });

  it("UT-FAV-05-H3 Can't open it again", { tags: ['@p2', '@happy'] }, () => {
    arrange().then(({ p }) => {
      playlistPage.favorite().click();
      confirm().findByRole('button', { name: 'Remove' }).click();
      cy.atPath('/');
      playlistPage.visit(p.id);
      playlistNotFound.expect();
    });
  });

  it('UT-FAV-05-H4 Cancel', { tags: ['@p2', '@happy'] }, () => {
    arrange().then(() => {
      playlistPage.favorite().click();
      confirm().findByRole('button', { name: 'Cancel' }).click();
      confirm().should('not.exist');
      playlistPage.favorite().should('have.text', 'Favorited');
      toast.region().find('li').should('not.exist');
    });
  });

  it('UT-FAV-05-H5 From the Home shelf', { tags: ['@p2', '@happy'] }, () => {
    arrange('/').then(() => {
      homePage.favorites.heart(solo()).should('have.attr', 'aria-label', `Remove ${solo()} from favorites`).click();
      confirm().should('contain.text', 'only Diego Ramos will be able to open it.');
    });
  });
});
