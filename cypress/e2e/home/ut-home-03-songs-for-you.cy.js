// UT-HOME-03 Songs for you (UI-Test-Design.md §11.4). Who: fresh · Start: /
// Random content: asserted by shape, never by which songs appear (§4.5).
import { fresh } from '../../support/data.js';
import { block } from '../../support/network.js';
import { homePage } from '../../pages/screens.js';

const songs = homePage.songsForYou;

/** Shuffle until the set of titles differs from `before` (twice at most: the sample is random). */
function shuffleUntilDifferent(before, attempt = 1) {
  homePage.shuffleSongs().click();
  songs.table().should('not.have.attr', 'aria-busy', 'true');
  songs.shouldHaveRows(6);
  songs
    .titles()
    .should('not.be.empty')
    .then((after) => {
      const same = [...after].sort().join('|') === [...before].sort().join('|');
      if (same && attempt < 2) shuffleUntilDifferent(before, attempt + 1);
      else expect(after.slice().sort(), 'titles after Shuffle').not.to.deep.eq(before.slice().sort());
    });
}

describe('UT-HOME-03 Songs for you', { tags: '@home' }, () => {
  it('UT-HOME-03-H1 Six random songs', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      songs.shouldHaveRows(6);
      songs.songs().each((song) => {
        expect(song.title, 'title').not.to.be.empty;
        expect(song.artist, 'artist').not.to.be.empty;
        expect(song.album, 'album').not.to.be.empty;
        expect(song.time, 'time').to.match(/^\d+:\d{2}$/);
        songs.addButton(song.title).should('be.visible');
      });
    });
  });

  it('UT-HOME-03-H2 Shuffle', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      songs.shouldHaveRows(6);
      songs
        .titles()
        .should('not.be.empty')
        .then((before) => shuffleUntilDifferent(before));
    });
  });

  it('UT-HOME-03-H3 See all', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.seeAll('Songs for you').click();
      cy.atPath('/songs');
    });
  });

  it('UT-HOME-03-R1 Random songs fail', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      songs.shouldHaveRows(6);
      block({ method: 'GET', pathname: '/api/v1/tracks/random' });
      cy.reload();
      homePage.error('Songs for you').should('contain.text', "Couldn't load this.");
      homePage.error('Songs for you').findByRole('button', { name: 'Try again' }).should('be.visible');
      homePage.section('Your favorites').findByRole('list', { name: 'Your favorites' }).should('be.visible');
      homePage.section('Your other playlists').should('be.visible');
      homePage.section('Playlists to discover').findByRole('alert').should('not.exist');
    });
  });
});
