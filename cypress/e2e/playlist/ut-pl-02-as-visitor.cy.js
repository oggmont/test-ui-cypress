// UT-PL-02 Playlist page as a signed-in visitor (UI-Test-Design.md §11.9, US-13).
// Who: stranger (a fresh user where the case changes something) · Start: /playlists/{pl_public}
import { data, fresh, api, until } from '../../support/data.js';
import { block } from '../../support/network.js';
import { AddMenu, toast, textOf } from '../../pages/components.js';
import { playlistPage, playlistNotFound } from '../../pages/screens.js';

const openAsStranger = (path) => cy.fastLogin(data().users.stranger, path);

describe('UT-PL-02 Playlist page as a signed-in visitor', { tags: '@pl' }, () => {
  it('UT-PL-02-H1 What a visitor sees', { tags: ['@p1', '@happy'] }, () => {
    const { pl } = data();
    openAsStranger(`/playlists/${pl.public.id}`);
    playlistPage.badge().should(($b) => expect(textOf($b)).to.eq('Playlist'));
    playlistPage.heading().should('have.text', pl.public.name);
    playlistPage.owner('Ana García').should('be.visible');
    cy.findByRole('main').contains('Songs for the drive.').should('be.visible');
    playlistPage.meta().should(($m) => {
      const [, songs, favs] = textOf($m).match(/^(\d+) songs · .+ · (\d+) favorites?$/) ?? [];
      expect(Number(songs), 'songs').to.eq(3);
      expect(Number(favs), 'favorites').to.be.at.least(2);
    });
    playlistPage.favorite().should('have.text', 'Favorite');
    playlistPage.copyLink().should('not.have.attr', 'aria-disabled');
  });

  it("UT-PL-02-H2 Add a song from someone else's playlist", { tags: ['@p2', '@happy'] }, () => {
    const { pl, run } = data();
    // A fresh visitor owns `Mine {run}`, so the fixture `stranger` stays read-only.
    fresh().then((me) => {
      api.playlist(me, `Mine ${run}`);
      cy.fastLogin(me, `/playlists/${pl.public.id}`);
      playlistPage.songs(pl.public.name).openAddMenu('Come Together');
      new AddMenu('Come Together').pick(`Mine ${run}`);
      toast.shouldSay(`Added “Come Together” to Mine ${run}`);
      until(
        () => api.ownedPlaylists(me),
        (pls) => pls[0]?.track_count === 1,
        'Mine has the song',
      );
      api.getPlaylist(me, pl.public.id).its('track_count').should('eq', 3);
    });
  });

  it('UT-PL-02-H3 Owner link', { tags: ['@p2', '@happy'] }, () => {
    const { pl, users } = data();
    openAsStranger(`/playlists/${pl.public.id}`);
    playlistPage.owner('Ana García').click();
    cy.atPath(`/u/${users.owner.username}`);
  });

  it('UT-PL-02-F1 No owner controls', { tags: ['@p2', '@role'] }, () => {
    const { pl, catalog } = data();
    openAsStranger(`/playlists/${pl.public.id}`);
    playlistPage.songs(pl.public.name).shouldHaveRows(3);
    cy.findByRole('button', { name: 'Edit details' }).should('not.exist');
    cy.findByRole('button', { name: `More for ${pl.public.name}` }).should('not.exist');
    for (const song of [catalog.t1, catalog.t2, catalog.t3]) {
      cy.findByRole('button', { name: `More for ${song.name}` }).should('not.exist');
    }
    playlistPage.noCapacity();
  });

  it("UT-PL-02-N1 Someone else's private playlist", { tags: ['@p2', '@notfound'] }, () => {
    openAsStranger(`/playlists/${data().pl.private.id}`);
    playlistNotFound.expect();
    playlistNotFound.goHome().should('be.visible');
  });

  it("UT-PL-02-N2 Doesn't exist", { tags: ['@p2', '@notfound'] }, () => {
    openAsStranger(`/playlists/${data().missingId}`);
    playlistNotFound.expect();
  });

  it('UT-PL-02-N3 Deleted', { tags: ['@p2', '@notfound'] }, () => {
    fresh().then((me) => {
      api.playlist(me, `Gone ${data().run}`).then((p) => {
        api.deletePlaylist(me, p.id);
        openAsStranger(`/playlists/${p.id}`);
        playlistNotFound.expect();
      });
    });
  });

  it('UT-PL-02-N4 Not a number', { tags: ['@p2', '@notfound'] }, () => {
    // Today: the API answers 400, shown as a load error (D-UT-02, Q-UT-02).
    openAsStranger('/playlists/abc');
    playlistPage.error().should('contain.text', "Couldn't load this playlist.");
    playlistPage.error().findByRole('button', { name: 'Try again' }).should('be.visible');
  });

  it('UT-PL-02-R1 Songs fail', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    const { pl } = data();
    openAsStranger(`/playlists/${pl.public.id}`);
    playlistPage.songs(pl.public.name).shouldHaveRows(3);
    block({ method: 'GET', url: /\/api\/v1\/playlists\/\d+\/tracks/ });
    cy.reload();
    playlistPage.heading().should('have.text', pl.public.name);
    playlistPage.error().should('contain.text', "Couldn't load the songs.");
    playlistPage.error().findByRole('button', { name: 'Try again' }).should('be.visible');
  });
});
