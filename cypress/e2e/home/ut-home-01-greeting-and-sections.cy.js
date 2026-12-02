// UT-HOME-01 Greeting and sections (UI-Test-Design.md §11.4). Who: fresh · Start: /
import { fresh } from '../../support/data.js';
import { homePage } from '../../pages/screens.js';

describe('UT-HOME-01 Greeting and sections', { tags: '@home' }, () => {
  it('UT-HOME-01-H1 Everything is there', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.expectGreeting(me.firstName);
      homePage
        .sectionHeadings()
        .should(($h) =>
          expect([...$h].map((h) => h.textContent.trim())).to.deep.eq([
            'Your favorites',
            'Songs for you',
            'Playlists to discover',
            'Your other playlists',
          ]),
        );
    });
  });
});
