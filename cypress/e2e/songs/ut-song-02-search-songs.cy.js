// UT-SONG-02 Search songs (UI-Test-Design.md §11.5, F7, D-08, US-17). Who: fresh · Start: /songs
import { data, fresh } from '../../support/data.js';
import { block } from '../../support/network.js';
import { AddMenu, textOf } from '../../pages/components.js';
import { songsPage } from '../../pages/screens.js';

const results = songsPage.results;
const random = songsPage.random;
const SEARCH_RESULTS = { url: /\/api\/v1\/tracks\?(.*&)?q=/ };

/** Fast login on /songs, then type `text` into the search box. */
function searchAs(me, text) {
  cy.fastLogin(me, '/songs');
  random.shouldHaveRows(20);
  songsPage.type(text);
}

const status = () => cy.findByRole('main').findByRole('status');

/** After a search for `come together`: the URL, the status and the row of the Beatles' song. */
function expectComeTogether() {
  cy.atPath('/songs?q=come+together');
  status().should(($s) => expect(textOf($s)).to.match(/^(\d+ songs match|1 song matches) “come together”$/));
  results.row('Come Together', 'The Beatles').then(($row) => {
    expect($row, 'row Come Together · The Beatles').to.have.length(1);
  });
  results.songs().should((songs) => {
    expect(
      songs.some((s) => s.title === 'Come Together' && s.artist === 'The Beatles' && s.album === 'Abbey Road'),
    ).to.eq(true);
  });
}

describe('UT-SONG-02 Search songs', { tags: '@song' }, () => {
  it('UT-SONG-02-H1 Search as you type', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.known);
      cy.atPath('/songs?q=come+together', { timeout: 2_000 });
      expectComeTogether();
    });
  });

  it("UT-SONG-02-H2 Accents and case don't matter", { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.accent);
      results
        .songs()
        .should((songs) => expect(songs.some((s) => s.artist.split(', ').includes('José José'))).to.eq(true));
    });
  });

  it('UT-SONG-02-H3 Enter searches at once', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      random.shouldHaveRows(20);
      // Freeze the page's timers: the 300 ms pause after typing can't end, so a search that
      // starts now was started by Enter. (No wall-clock bound: that would depend on the machine.)
      cy.clock(null, ['setTimeout']);
      songsPage.type(`${data().q.known}{enter}`);
      cy.atPath('/songs?q=come+together');
      // Run what queued meanwhile (the app's own zero-delay timers), then give the page real time back.
      cy.tick(1_000);
      cy.clock().invoke('restore');
      expectComeTogether();
    });
  });

  it('UT-SONG-02-H4 Clear with ✕', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.known);
      expectComeTogether();
      songsPage.clear().click();
      songsPage.search().should('have.value', '').and('have.focus');
      cy.atPath('/songs');
      random.shouldHaveRows(20);
    });
  });

  it('UT-SONG-02-H5 Clear with Esc', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.known);
      expectComeTogether();
      songsPage.search().type('{esc}');
      songsPage.search().should('have.value', '').and('have.focus');
      cy.atPath('/songs');
      random.shouldHaveRows(20);
    });
  });

  it('UT-SONG-02-H6 Back and Forward', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.known);
      expectComeTogether();
      cy.go('back');
      cy.atPath('/songs');
      songsPage.search().should('have.value', '');
      random.shouldHaveRows(20);
      cy.go('forward');
      songsPage.search().should('have.value', 'come together');
      expectComeTogether();
    });
  });

  it('UT-SONG-02-H7 Deep link', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs?q=daft+punk');
      songsPage.search().should('have.value', 'daft punk');
      results.songs().should((songs) => {
        expect(songs.length).to.be.greaterThan(0);
        expect(songs.some((s) => s.artist.split(', ').includes('Daft Punk'))).to.eq(true);
      });
    });
  });

  it('UT-SONG-02-H8 Load more results', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.many);
      results.shouldHaveRows(20);
      songsPage.loadMoreResults().click();
      results.shouldHaveRows(40);
      // The button stays while more remain (q_many has more than 20; it shows when > 40).
      status().then(($s) => {
        const total = Number(textOf($s).match(/^(\d+)/)[1]);
        if (total > 40) songsPage.loadMoreResults().should('be.visible');
        else cy.findByRole('button', { name: 'Load more results' }).should('not.exist');
      });
    });
  });

  it('UT-SONG-02-H9 Shuffle ends a search', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.known);
      expectComeTogether();
      songsPage.shuffle().click();
      songsPage.search().should('have.value', '');
      cy.atPath('/songs');
      random.shouldHaveRows(20);
    });
  });

  it('UT-SONG-02-H10 Add from results', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      searchAs(me, data().q.known);
      expectComeTogether();
      results
        .row('Come Together', 'The Beatles')
        .findByRole('button', { name: 'Add Come Together to a playlist' })
        .click();
      new AddMenu('Come Together').label().should('be.visible');
    });
  });

  it('UT-SONG-02-E1 One character', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      searchAs(me, 'a');
      // Longer than the 300 ms pause: a search would have started by now.
      // eslint-disable-next-line cypress/no-unnecessary-waiting -- a time window is what this checks (or a poll interval)
      cy.wait(600);
      cy.atPath('/songs');
      random.shouldHaveRows(20);
      status().should('not.exist');
    });
  });

  it('UT-SONG-02-E2 Only spaces', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      searchAs(me, '   {enter}');
      // eslint-disable-next-line cypress/no-unnecessary-waiting -- a time window is what this checks (or a poll interval)
      cy.wait(600);
      cy.atPath('/songs');
      random.shouldHaveRows(20);
      status().should('not.exist');
    });
  });

  it('UT-SONG-02-N1 No results', { tags: ['@p2', '@notfound'] }, () => {
    const { none } = data().q;
    fresh().then((me) => {
      searchAs(me, none);
      status().should('contain.text', `No songs match “${none}”`);
      status().should('contain.text', 'Check the spelling, or try an artist or album name.');
      status().findByRole('button', { name: 'Clear search' }).click();
      cy.atPath('/songs');
      random.shouldHaveRows(20);
    });
  });

  it('UT-SONG-02-I1 Special characters', { tags: ['@p2', '@invalid'] }, () => {
    const q = `%_'"<b>x</b>`;
    cy.on('window:alert', () => {
      throw new Error('An alert ran: markup was executed');
    });
    fresh().then((me) => {
      searchAs(me, q);
      // Either results or the no-results state; the query shows as literal text.
      status().should(($s) => expect(textOf($s)).to.contain(`“${q}”`));
      cy.findByRole('main')
        .find('b')
        .filter((_, b) => b.textContent === 'x')
        .should('not.exist');
    });
  });

  it('UT-SONG-02-R1 Search fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      random.shouldHaveRows(20);
      block({ method: 'GET', ...SEARCH_RESULTS });
      songsPage.type(data().q.known);
      songsPage.error().should('contain.text', "Search isn't working right now.");
      songsPage.error().findByRole('button', { name: 'Try again' }).should('be.visible');
    });
  });
});
