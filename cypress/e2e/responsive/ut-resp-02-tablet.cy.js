// UT-RESP-02 Tablet layout (UI-Test-Design.md §11.14). Viewport 700 × 1000, tablet · Who: fresh · Start: /
import { fresh } from '../../support/data.js';
import { TABLET } from '../../support/viewports.js';
import { header } from '../../pages/components.js';
import { discoverPage, homePage } from '../../pages/screens.js';

describe('UT-RESP-02 Tablet layout', { tags: ['@resp', '@tablet'], ...TABLET }, () => {
  it('UT-RESP-02-H1 Top bar, no tab bar', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      header.main().should('be.visible');
      cy.findByRole('navigation', { name: 'Tabs' }).should('not.exist');
    });
  });

  it('UT-RESP-02-H2 Three columns', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      discoverPage.grid.items().should('have.length.at.least', 4);
      discoverPage.grid.items().should(($items) => {
        const boxes = [...$items].map((el) => el.getBoundingClientRect());
        const firstRow = boxes.filter((b) => Math.abs(b.top - boxes[0].top) < 2);
        expect(new Set(firstRow.map((b) => Math.round(b.left))).size, 'cards in the first row').to.eq(3);
      });
    });
  });

  it('UT-RESP-02-H3 Compact header', { tags: ['@p3', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.greeting().should('be.visible');
      // Below 800 px the nav links lose their icons…
      for (const name of ['Home', 'Songs', 'Discover']) header.navLink(name).find('svg').should('not.be.visible');
      // …and New playlist is a +: icon only, its accessible name unchanged.
      header.newPlaylist().should(($b) => expect($b[0].getBoundingClientRect().width, 'button width').to.be.below(60));
      header.newPlaylist().find('svg').should('be.visible');
    });
  });
});
