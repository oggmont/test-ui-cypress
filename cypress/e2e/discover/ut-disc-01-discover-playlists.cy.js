// UT-DISC-01 Discover playlists (UI-Test-Design.md §11.8, BR-07, D-12, US-10).
// Who: fresh · Start: /discover · Data: pl_public exists.
import { data, fresh, fresh2, api } from '../../support/data.js';
import { block, mockJson, EMPTY_PAGE } from '../../support/network.js';
import { toast, replaceDialog, textOf } from '../../pages/components.js';
import { discoverPage } from '../../pages/screens.js';

const grid = discoverPage.grid;
const RANDOM = { method: 'GET', pathname: '/api/v1/playlists/random' };

const expectGrid = () =>
  grid.cards().should((cards) => {
    expect(cards.length, 'cards').to.be.within(1, 12);
    for (const card of cards) expect(card.meta, `${card.name} meta`).not.to.match(/^by you/);
  });

describe('UT-DISC-01 Discover playlists', { tags: '@disc' }, () => {
  it('UT-DISC-01-H1 The grid', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      discoverPage.heading().should('be.visible');
      discoverPage
        .intro()
        .should(($p) => expect(textOf($p)).to.eq('Public playlists from other people. Your favorites: 0 of 5'));
      expectGrid();
    });
  });

  it('UT-DISC-01-H2 Open a card', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      grid
        .cards()
        .should('not.be.empty')
        .then(([first]) => {
          grid.link(first.name).click();
          cy.atPath(/^\/playlists\/\d+$/);
        });
    });
  });

  it('UT-DISC-01-H3 Favorite from a card', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      grid
        .cards()
        .should('not.be.empty')
        .then(([first]) => {
          grid.heart(first.name).should('have.attr', 'aria-pressed', 'false').click();
          grid.heart(first.name).should('have.attr', 'aria-pressed', 'true');
          toast.shouldSay(`Added ${first.name} to favorites · 1 of 5`);
          discoverPage.intro().should(($p) => expect(textOf($p)).to.contain('Your favorites: 1 of 5'));
          grid.link(first.name).should('exist');
        });
    });
  });

  it('UT-DISC-01-H4 Shuffle', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.intercept(RANDOM).as('random');
      cy.fastLogin(me, '/discover');
      expectGrid();
      cy.wait('@random');
      discoverPage.shuffle().click();
      cy.wait('@random');
      expectGrid();
    });
  });

  it('UT-DISC-01-H5 Load more', { tags: ['@p3', '@happy'] }, () => {
    // At least 13 public playlists by others: three helper users, each with five favorites of their own.
    // Discover leaves out empty playlists, so each has a song.
    const { run, catalog } = data();
    for (let i = 1; i <= 3; i += 1) {
      fresh({ displayName: `Helper ${i}` }).then((helper) => {
        for (const letter of ['A', 'B', 'C', 'D', 'E']) {
          api
            .playlist(helper, `H${i}${letter} ${run}`, { tracks: [catalog.t1] })
            .then((p) => api.favorite(helper, p.id));
        }
      });
    }
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      grid.cards().should('have.length', 12);
      discoverPage.loadMore().click();
      grid.cards().should((cards) => {
        expect(cards.length).to.be.greaterThan(12);
        const names = cards.map((c) => c.href);
        expect(new Set(names).size, 'no card twice').to.eq(names.length);
      });
    });
  });

  it('UT-DISC-01-H6 Excludes what I favorited', { tags: ['@p2', '@happy'] }, () => {
    const { pl } = data();
    fresh().then((me) => {
      api.favorite(me, pl.public.id);
      cy.intercept(RANDOM).as('random');
      cy.fastLogin(me, '/discover');
      cy.wait('@random');
      for (let i = 0; i < 3; i += 1) {
        grid.names().should('not.include', pl.public.name);
        discoverPage.shuffle().click();
        cy.wait('@random');
      }
      grid.names().should('not.include', pl.public.name);
    });
  });

  it('UT-DISC-01-E1 Nothing to discover', { tags: ['@p3', '@empty', '@mock'] }, () => {
    mockJson(RANDOM, EMPTY_PAGE(12));
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      cy.findByRole('main').contains("You've favorited everything we found").should('be.visible');
      cy.findByRole('main').contains('Check back later for new playlists.').should('be.visible');
    });
  });

  it('UT-DISC-01-N1 Became private before the click', { tags: ['@p3', '@notfound', '@mock'] }, () => {
    const name = `Fading ${data().run}`;
    fresh2().then((other) => {
      api.playlist(other, name).then((p) => {
        api.favorite(other, p.id);
        api.getPlaylist(other, p.id).then((playlist) => {
          mockJson(RANDOM, { items: [playlist], limit: 12, offset: 0, total: 1 });
          fresh().then((me) => {
            cy.fastLogin(me, '/discover');
            grid.link(name).should('exist');
            // Its last favorite goes away behind the page: now it's private.
            api.unfavorite(other, p.id);
            grid.heart(name).click();
            toast.shouldSay('That playlist is no longer public.');
            // The card is gone (here the grid with it: it was the only one).
            cy.findByRole('main').find(`a[title="${name}"]`).should('not.exist');
          });
        });
      });
    });
  });

  it('UT-DISC-01-L1 At 5 favorites', { tags: ['@p3', '@limit'] }, () => {
    fresh().then((me) => {
      api.fiveFavorites(me);
      cy.fastLogin(me, '/discover');
      grid
        .cards()
        .should('not.be.empty')
        .then(([first]) => {
          grid.heart(first.name).click();
          replaceDialog.dialog().should('be.visible');
        });
    });
  });

  it('UT-DISC-01-R1 Fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      block(RANDOM);
      cy.fastLogin(me, '/discover');
      discoverPage.error().should('contain.text', "Couldn't load playlists.");
      discoverPage.error().findByRole('button', { name: 'Try again' }).should('be.visible');
    });
  });
});
