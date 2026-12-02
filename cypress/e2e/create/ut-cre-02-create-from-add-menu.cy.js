// UT-CRE-02 Create a playlist from the add menu (UI-Test-Design.md §11.7, F3, US-08).
// Who: fresh · Start: /songs?q=come+together
import { data, fresh, api } from '../../support/data.js';
import { AddMenu, PlaylistFormDialog, toast } from '../../pages/components.js';
import { songsPage } from '../../pages/screens.js';

const SONG = 'Come Together';
const menu = new AddMenu(SONG);
const form = new PlaylistFormDialog('New playlist');

function openMenu() {
  songsPage.results
    .row(SONG, 'The Beatles')
    .findByRole('button', { name: `Add ${SONG} to a playlist` })
    .click();
  menu.label().should('be.visible');
}

describe('UT-CRE-02 Create a playlist from the add menu', { tags: '@cre' }, () => {
  it('UT-CRE-02-H1 Create with the song in it', { tags: ['@p1', '@happy'] }, () => {
    const name = `Road ${data().run}`;
    fresh().then((me) => {
      cy.fastLogin(me, '/songs?q=come+together');
      openMenu();
      menu.newPlaylist().click();
      form.dialog().should('contain.text', `“${SONG}” will be the first song.`);
      form.fill({ name });
      form.submit().click();
      toast.shouldSay(`Created ${name} and added “${SONG}”`);
      cy.atPath('/songs?q=come+together');
      api.ownedPlaylists(me).then((pls) => {
        const road = pls.find((p) => p.name === name);
        expect(road, name).to.exist;
        api.tracksOf(me, road.playlist_id).should((items) => {
          expect(items.map((i) => i.track.name)).to.deep.eq([SONG]);
          expect(items[0].track.track_id).to.eq(data().catalog.t1.id);
        });
      });
    });
  });

  it('UT-CRE-02-H2 Cancel creates nothing', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs?q=come+together');
      openMenu();
      menu.newPlaylist().click();
      form.cancel().click();
      form.dialog().should('not.exist');
      openMenu();
      menu.message("You don't have a playlist yet.").should('be.visible');
    });
  });

  it('UT-CRE-02-L1 At 20 playlists', { tags: ['@p3', '@limit'] }, () => {
    fresh().then((me) => {
      api.playlistsUpTo(me, 20);
      cy.fastLogin(me, '/songs?q=come+together');
      openMenu();
      menu.newPlaylist().click();
      toast.shouldSay('You have 20 playlists, the most allowed. Delete one to make a new one.');
      form.dialog().should('not.exist');
    });
  });
});
