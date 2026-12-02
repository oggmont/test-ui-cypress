// UT-HOME-04 Playlists to discover (UI-Test-Design.md §11.4). Who: fresh · Start: /
// Data: pl_public exists (another person's public playlist).
import { fresh } from '../../support/data.js';
import { block, mockJson, EMPTY_PAGE } from '../../support/network.js';
import { homePage, playlistPage } from '../../pages/screens.js';

const shelf = homePage.discover;

describe('UT-HOME-04 Playlists to discover', { tags: '@home' }, () => {
  it("UT-HOME-04-H1 Other people's public playlists", { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      shelf.cards().should((cards) => {
        expect(cards.length, 'cards').to.be.within(1, 4);
        for (const card of cards) expect(card.meta, `${card.name} meta`).not.to.match(/^by you/);
      });
      // None of them is one of my favorites (a new user has none: every heart is off).
      shelf
        .list()
        .findAllByRole('button', { name: /^Favorite / })
        .each(($b) => expect($b).to.have.attr('aria-pressed', 'false'));
      shelf
        .list()
        .findByRole('button', { name: /from favorites$/ })
        .should('not.exist');
    });
  });

  it('UT-HOME-04-H2 See all', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.seeAll('Playlists to discover').click();
      cy.atPath('/discover');
    });
  });

  it('UT-HOME-04-H3 Open one', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      shelf
        .cards()
        .should('not.be.empty')
        .then((cards) => {
          const [first] = cards;
          shelf.link(first.name).click();
          cy.atPath(/^\/playlists\/\d+$/);
          playlistPage.heading().should('have.text', first.name);
        });
    });
  });

  it('UT-HOME-04-E1 Nothing left to discover', { tags: ['@p3', '@empty', '@mock'] }, () => {
    mockJson({ method: 'GET', pathname: '/api/v1/playlists/random' }, EMPTY_PAGE(4));
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.section('Playlists to discover').contains("You've favorited everything we found").should('be.visible');
      homePage.section('Playlists to discover').contains('Check back later.').should('be.visible');
    });
  });

  it('UT-HOME-04-R1 Fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      shelf.list().should('be.visible');
      block({ method: 'GET', pathname: '/api/v1/playlists/random' });
      cy.reload();
      homePage.error('Playlists to discover').should('contain.text', "Couldn't load this.");
      homePage.error('Playlists to discover').findByRole('button', { name: 'Try again' }).should('be.visible');
      homePage.songsForYou.shouldHaveRows(6);
    });
  });
});
