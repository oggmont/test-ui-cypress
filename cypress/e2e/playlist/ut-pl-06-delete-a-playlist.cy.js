// UT-PL-06 Delete a playlist (UI-Test-Design.md §11.9, F6, US-15, Q-09).
// Who: fresh with P = Doomed {run} (3 songs) · Start: /playlists/{P}
// "fan has P as a favorite": a second fresh user plays fan, so the fixture stays read-only.
import { data, fresh, fresh2, api } from '../../support/data.js';
import { block } from '../../support/network.js';
import { alertDialog, toast, textOf } from '../../pages/components.js';
import { playlistPage, playlistNotFound, homePage } from '../../pages/screens.js';

const doomed = () => `Doomed ${data().run}`;
const confirm = () => alertDialog(`Delete ${doomed()}?`);

/** fresh owns P (3 songs). With `fan`, another person has it as a favorite. Yields `{ me, p, other }`. */
function arrange({ fan = false } = {}) {
  const { catalog } = data();
  return fresh().then((me) =>
    api.playlist(me, doomed(), { tracks: [catalog.t1, catalog.t2, catalog.t3] }).then((p) => {
      if (!fan) return cy.wrap({ me, p }, { log: false });
      // Public first (the owner favorites it), the other person favorites it, the owner steps back.
      api.favorite(me, p.id);
      return fresh2().then((other) => {
        api.favorite(other, p.id);
        api.unfavorite(me, p.id);
        return cy.wrap({ me, p, other }, { log: false });
      });
    }),
  );
}

function openConfirmation(me, p) {
  cy.fastLogin(me, `/playlists/${p.id}`);
  playlistPage.heading().should('have.text', doomed());
  playlistPage.more(doomed()).click();
  playlistPage.menuItem('Delete playlist').click();
  confirm().should('be.visible');
}

const deleteIt = () => confirm().findByRole('button', { name: 'Delete playlist' }).click();

describe('UT-PL-06 Delete a playlist', { tags: '@pl' }, () => {
  it('UT-PL-06-H1 Delete', { tags: ['@p1', '@happy'] }, () => {
    arrange().then(({ me, p }) => {
      openConfirmation(me, p);
      confirm().should(($d) => expect(textOf($d)).to.contain("Its 3 songs are removed from it. This can't be undone."));
      deleteIt();
      toast.shouldSay(`Deleted ${doomed()}`);
      cy.atPath('/');
      homePage.greeting().should('be.visible');
      homePage.section('Your other playlists').contains('No other playlists').should('be.visible');
      cy.findByRole('main').find(`a[title="${doomed()}"]`).should('not.exist');
    });
  });

  it('UT-PL-06-H2 Cancel', { tags: ['@p2', '@happy'] }, () => {
    arrange().then(({ me, p }) => {
      openConfirmation(me, p);
      confirm().findByRole('button', { name: 'Cancel' }).click();
      confirm().should('not.exist');
      cy.atPath(`/playlists/${p.id}`);
      api.getPlaylist(me, p.id).its('name').should('eq', doomed());
    });
  });

  it('UT-PL-06-H3 Others will lose it', { tags: ['@p2', '@happy'] }, () => {
    arrange({ fan: true }).then(({ me, p }) => {
      openConfirmation(me, p);
      confirm().should(($d) =>
        expect(textOf($d)).to.contain('1 other person has it in their favorites and will lose it.'),
      );
    });
  });

  it('UT-PL-06-H4 The link is dead afterwards', { tags: ['@p2', '@happy'] }, () => {
    arrange().then(({ me, p }) => {
      openConfirmation(me, p);
      deleteIt();
      cy.atPath('/');
      playlistPage.visit(p.id);
      playlistNotFound.expect();
    });
  });

  it("UT-PL-06-H5 Gone from a fan's favorites", { tags: ['@p3', '@happy'] }, () => {
    arrange({ fan: true }).then(({ me, p, other }) => {
      openConfirmation(me, p);
      deleteIt();
      cy.atPath('/');
      cy.clearAllSessionStorage();
      cy.fastLogin(other, '/');
      homePage.favorites.emptySlots().should('have.length', 5);
      homePage.favorites.names().should('not.include', doomed());
    });
  });

  it('UT-PL-06-R1 Fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    arrange().then(({ me, p }) => {
      openConfirmation(me, p);
      block({ method: 'DELETE', pathname: `/api/v1/playlists/${p.id}` });
      deleteIt();
      toast.shouldSay(new RegExp(`^Couldn't delete ${doomed()}\\.`));
      cy.atPath(`/playlists/${p.id}`);
    });
  });
});
