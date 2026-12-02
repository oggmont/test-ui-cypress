// UT-PL-05 Remove a song (UI-Test-Design.md §11.9, F6, US-15).
// Who: fresh with P = List {run} holding {t1} {t2} {t3} · Start: /playlists/{P}
import { data, fresh, api } from '../../support/data.js';
import { block } from '../../support/network.js';
import { toast } from '../../pages/components.js';
import { playlistPage } from '../../pages/screens.js';

const SOMETHING = 'Something';

/** fresh with P; opens its page. Yields `{ me, p, songs }`. */
function openList(tracks) {
  const { run, catalog } = data();
  const name = `List ${run}`;
  return fresh().then((me) =>
    api.playlist(me, name, { tracks: tracks ?? [catalog.t1, catalog.t2, catalog.t3] }).then((p) => {
      cy.fastLogin(me, `/playlists/${p.id}`);
      const songs = playlistPage.songs(name);
      songs.shouldHaveRows((tracks ?? [1, 2, 3]).length);
      return cy.wrap({ me, p, songs }, { log: false });
    }),
  );
}

function remove(song) {
  playlistPage.songs(`List ${data().run}`).rowMenu(song).click();
  playlistPage.menuItem('Remove from playlist').click();
}

describe('UT-PL-05 Remove a song', { tags: '@pl' }, () => {
  it('UT-PL-05-H1 Remove', { tags: ['@p1', '@happy'] }, () => {
    openList().then(({ songs }) => {
      remove(SOMETHING);
      songs.titles().should('not.include', SOMETHING);
      toast.shouldSay(`Removed “${SOMETHING}”`);
      toast.undo().should('be.visible');
      playlistPage.capacity().should('have.text', '2 / 20 songs');
    });
  });

  it('UT-PL-05-H2 Undo', { tags: ['@p2', '@happy'] }, () => {
    openList().then(({ songs }) => {
      remove(SOMETHING);
      toast.shouldSay(`Removed “${SOMETHING}”`);
      toast.undo().click();
      songs.titles().should((titles) => expect(titles[1]).to.eq(SOMETHING));
      playlistPage.capacity().should('have.text', '3 / 20 songs');
    });
  });

  it('UT-PL-05-H3 Remove the last song', { tags: ['@p2', '@happy'] }, () => {
    openList([data().catalog.t2]).then(() => {
      remove(SOMETHING);
      playlistPage.empty('No songs yet').should('be.visible');
      cy.findByRole('main').findByRole('link', { name: 'Find songs' }).should('be.visible');
    });
  });

  it('UT-PL-05-P1 Changed meanwhile', { tags: ['@p3', '@stale'] }, () => {
    openList().then(({ me, p, songs }) => {
      api.touch(me, p.id);
      remove(SOMETHING);
      toast.shouldSay("This playlist changed. We've reloaded it.");
      songs.shouldHaveRows(4);
      songs.titles().should('include', SOMETHING);
    });
  });

  it('UT-PL-05-R1 Fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    openList().then(({ songs }) => {
      block({ method: 'DELETE', url: /\/api\/v1\/playlists\/\d+\/tracks\/\d+/ });
      remove(SOMETHING);
      toast.shouldSay(/^Couldn't remove the song\./);
      songs.titles().should('include', SOMETHING);
    });
  });
});
