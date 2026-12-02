// UT-HOME-02 Your favorites shelf (UI-Test-Design.md §11.4). Who: fresh · Start: / · Data: per case.
import { data, fresh, api } from '../../support/data.js';
import { block } from '../../support/network.js';
import { toast, textOf } from '../../pages/components.js';
import { homePage } from '../../pages/screens.js';

const shelf = homePage.favorites;
const count = () => homePage.count('Your favorites');

describe('UT-HOME-02 Your favorites', { tags: '@home' }, () => {
  it('UT-HOME-02-H1 Favorites A–Z, then empty slots', { tags: ['@p1', '@happy'] }, () => {
    const { run, pl } = data();
    fresh().then((me) => {
      api.playlist(me, `Zulu ${run}`).then((zulu) => api.favorite(me, zulu.id));
      api.favorite(me, pl.public.id);
      cy.fastLogin(me, '/');
      count().should(($c) => expect(textOf($c)).to.eq('2 of 5 · public, A–Z'));
      shelf.cards().should((cards) => {
        expect(cards.map((c) => c.name)).to.deep.eq([pl.public.name, `Zulu ${run}`]);
        expect(cards.map((c) => c.meta)).to.deep.eq(['by Ana García · 3 songs', 'by you · 0 songs']);
      });
      shelf.emptySlots().should('have.length', 3);
      shelf.heart(pl.public.name).should('have.attr', 'aria-pressed', 'true');
      shelf.heart(`Zulu ${run}`).should('have.attr', 'aria-pressed', 'true');
    });
  });

  it('UT-HOME-02-H2 An empty slot goes to Discover', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      shelf.emptySlots().first().click();
      cy.atPath('/discover');
    });
  });

  it('UT-HOME-02-H3 Unfavorite from the shelf', { tags: ['@p2', '@happy'] }, () => {
    const { pl } = data();
    fresh().then((me) => {
      api.favorite(me, pl.public.id);
      cy.fastLogin(me, '/');
      shelf.heart(pl.public.name).should('have.attr', 'aria-pressed', 'true').click();
      toast.shouldSay(`Removed ${pl.public.name} from favorites`);
      toast.undo().should('be.visible');
      count().should(($c) => expect(textOf($c)).to.match(/^0 of 5\b/));
      shelf.emptySlots().should('have.length', 5);
    });
  });

  it('UT-HOME-02-E1 New user', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      count().should(($c) => expect(textOf($c)).to.eq('0 of 5 · public, A–Z'));
      homePage
        .section('Your favorites')
        .contains("Favorite up to 5 playlists. They're public and appear on your profile.")
        .should('be.visible');
      shelf.emptySlots().should('have.length', 5);
    });
  });

  it('UT-HOME-02-R1 Favorites fail', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.songsForYou.shouldHaveRows(6);
      block({ method: 'GET', pathname: '/api/v1/me/following/playlists' });
      cy.reload();
      homePage.error('Your favorites').should('contain.text', "Couldn't load this.");
      homePage.error('Your favorites').findByRole('button', { name: 'Try again' }).should('be.visible');
      homePage.songsForYou.shouldHaveRows(6);
    });
  });
});
