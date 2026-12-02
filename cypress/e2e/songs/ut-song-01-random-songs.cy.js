// UT-SONG-01 Random songs (UI-Test-Design.md §11.5, BR-01, US-04). Who: fresh · Start: /songs
import { fresh } from '../../support/data.js';
import { block } from '../../support/network.js';
import { songsPage } from '../../pages/screens.js';

const random = songsPage.random;
const numbers = (n) => Array.from({ length: n }, (_, i) => String(i + 1));

describe('UT-SONG-01 Random songs', { tags: '@song' }, () => {
  it('UT-SONG-01-H1 Twenty random songs', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.heading().should('be.visible');
      cy.findByRole('main')
        .contains('A random handful from the catalog. Search, or shuffle for more.')
        .should('be.visible');
      random
        .columnHeaders()
        .should(($h) =>
          expect([...$h].slice(0, 5).map((h) => h.textContent.trim())).to.deep.eq([
            '#',
            'Title',
            'Artist',
            'Album',
            'Time',
          ]),
        );
      random.shouldHaveRows(20);
      random.songs().should((songs) => expect(songs.map((s) => s.number)).to.deep.eq(numbers(20)));
      random
        .table()
        .findAllByRole('button', { name: /^Add .+ to a playlist$/ })
        .should('have.length', 20);
    });
  });

  it('UT-SONG-01-H2 Load more', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      random.shouldHaveRows(20);
      songsPage.loadMore().click();
      random.shouldHaveRows(40);
      random.songs().should((songs) => expect(songs.map((s) => s.number)).to.deep.eq(numbers(40)));
    });
  });

  it('UT-SONG-01-H3 Shuffle', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      random.shouldHaveRows(20);
      random
        .titles()
        .should('not.be.empty')
        .then((before) => {
          const differs = (after) => after.slice().sort().join('|') !== before.slice().sort().join('|');
          const shuffle = (attempt) => {
            songsPage.shuffle().click();
            random.shouldHaveRows(20);
            random
              .titles()
              .should('not.be.empty')
              .then((after) => {
                if (!differs(after) && attempt < 2) shuffle(attempt + 1);
                else expect(differs(after), 'a different set after Shuffle').to.eq(true);
              });
          };
          shuffle(1);
        });
      cy.atPath('/songs');
    });
  });

  it('UT-SONG-01-R1 Fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      const songs = block({ method: 'GET', pathname: '/api/v1/tracks/random' });
      cy.fastLogin(me, '/songs');
      songsPage.error().should('contain.text', "Couldn't load songs.");
      songs.unblock();
      songsPage.error().findByRole('button', { name: 'Try again' }).click();
      random.shouldHaveRows(20);
    });
  });
});
