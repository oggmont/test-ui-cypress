// UT-HOME-05 Your other playlists (UI-Test-Design.md §11.4, BR-02, BR-12). Who: fresh · Start: /
import { data, fresh, fresh2, api } from '../../support/data.js';
import { block } from '../../support/network.js';
import { PlaylistFormDialog, textOf } from '../../pages/components.js';
import { homePage, playlistPage } from '../../pages/screens.js';

const mine = homePage.mine;

describe('UT-HOME-05 Your other playlists', { tags: '@home' }, () => {
  it('UT-HOME-05-H1 Non-favorites, newest first', { tags: ['@p1', '@happy'] }, () => {
    const { run } = data();
    fresh().then((me) => {
      api.playlist(me, `First ${run}`);
      api.playlist(me, `Second ${run}`);
      api.playlist(me, `Third ${run}`).then((third) => api.favorite(me, third.id));
      cy.fastLogin(me, '/');
      homePage.count('Your other playlists').should(($c) => expect(textOf($c)).to.eq('3 of 20'));
      mine.names().should('deep.eq', [`Second ${run}`, `First ${run}`]);
      homePage.favorites.names().should('deep.eq', [`Third ${run}`]);
      homePage
        .section('Your other playlists')
        .contains('Private unless someone has them as a favorite. Favorite one to make it public.')
        .should('be.visible');
    });
  });

  it('UT-HOME-05-H2 Public because someone else has it', { tags: ['@p2', '@happy'] }, () => {
    const { run, catalog } = data();
    // "favorited by fan only": another person, here a second fresh user, so the fixture `fan` stays read-only.
    fresh().then((me) => {
      api.playlist(me, `Liked ${run}`, { tracks: [catalog.t1, catalog.t2] }).then((liked) => {
        // Only a public playlist can be favorited: the owner opens it up, the other person
        // favorites it, the owner steps back (it stays public through that favorite).
        api.favorite(me, liked.id);
        fresh2().then((other) => api.favorite(other, liked.id));
        api.unfavorite(me, liked.id);
      });
      cy.fastLogin(me, '/');
      mine.meta(`Liked ${run}`).should('eq', '2 songs · Public · 1 favorite');
    });
  });

  it('UT-HOME-05-H3 Open one', { tags: ['@p2', '@happy'] }, () => {
    const { run } = data();
    fresh().then((me) => {
      api.playlist(me, `First ${run}`).then((first) => {
        cy.fastLogin(me, '/');
        mine.link(`First ${run}`).click();
        cy.atPath(`/playlists/${first.id}`);
        playlistPage.heading().should('have.text', `First ${run}`);
      });
    });
  });

  it('UT-HOME-05-E1 No other playlists', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      const sec = homePage.section('Your other playlists');
      sec.contains('No other playlists').should('be.visible');
      homePage.section('Your other playlists').contains('Make one with New playlist.').should('be.visible');
      homePage.section('Your other playlists').findByRole('button', { name: 'New playlist' }).click();
      new PlaylistFormDialog('New playlist').dialog().should('be.visible');
    });
  });

  it('UT-HOME-05-R1 Fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.section('Your other playlists').contains('No other playlists').should('be.visible');
      block({ method: 'GET', pathname: '/api/v1/me/playlists' });
      cy.reload();
      homePage.error('Your other playlists').should('contain.text', "Couldn't load this.");
      homePage.error('Your other playlists').findByRole('button', { name: 'Try again' }).should('be.visible');
      homePage.songsForYou.shouldHaveRows(6);
    });
  });
});
