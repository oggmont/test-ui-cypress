// UT-PL-01 Playlist page as its owner (UI-Test-Design.md §11.9, BR-12, BR-03, US-13, US-19).
// Who: owner (read-only cases) or fresh · Start: /playlists/{id}
import { data, fresh, api } from '../../support/data.js';
import { textOf } from '../../pages/components.js';
import { playlistPage, homePage } from '../../pages/screens.js';

const badgeIs = (text) => playlistPage.badge().should(($b) => expect(textOf($b)).to.eq(text));

describe('UT-PL-01 Playlist page as its owner', { tags: '@pl' }, () => {
  it('UT-PL-01-H1 Private playlist', { tags: ['@p1', '@happy'] }, () => {
    const { users, pl, run, catalog } = data();
    const name = pl.private.name;
    cy.fastLogin(users.owner, `/playlists/${pl.private.id}`);
    badgeIs('Private playlist · only you');
    playlistPage.heading().should('have.text', `Hidden ${run}`);
    playlistPage.owner('Ana García').should('have.attr', 'href', `/u/${users.owner.username}`);
    cy.findByRole('main').contains('Not for sharing.').should('be.visible');
    playlistPage.meta().should(($m) => expect(textOf($m)).to.match(/^3 songs · .+ · 0 favorites$/));
    playlistPage.favorite().should('have.text', 'Favorite').and('have.attr', 'aria-pressed', 'false');
    playlistPage.copyLink().should('have.attr', 'aria-disabled', 'true');
    playlistPage.editDetails().should('be.visible');
    playlistPage.more(name).should('be.visible');
    playlistPage.privateHint().should('be.visible');
    for (const song of [catalog.t1, catalog.t2, catalog.t3]) {
      playlistPage.songs(name).rowMenu(song.name).should('be.visible');
    }
    playlistPage.capacity().should('have.text', '3 / 20 songs');
  });

  it('UT-PL-01-H2 Public, on my profile', { tags: ['@p2', '@happy'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.owner, `/playlists/${pl.public.id}`);
    badgeIs('Public playlist · on your profile');
    playlistPage.favorite().should('have.text', 'Favorited').and('have.attr', 'aria-pressed', 'true');
    playlistPage.copyLink().should('not.have.attr', 'aria-disabled');
    cy.findByRole('main').contains("Private playlists can't be shared.").should('not.exist');
    playlistPage.meta().should(($m) => {
      const n = Number(textOf($m).match(/· (\d+) favorites?$/)?.[1]);
      expect(n, 'favorites').to.be.at.least(2);
    });
  });

  it('UT-PL-01-H3 Public through someone else', { tags: ['@p2', '@happy'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.owner, `/playlists/${pl.fanned.id}`);
    badgeIs("Public playlist · in 1 person's favorites");
    playlistPage.favorite().should('have.attr', 'aria-pressed', 'false');
  });

  it('UT-PL-01-E1 No songs', { tags: ['@p2', '@empty'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.owner, `/playlists/${pl.empty.id}`);
    playlistPage.empty('No songs yet').should('be.visible');
    cy.findByRole('main').contains('Add songs from Home or the Songs screen.').should('be.visible');
    playlistPage.noCapacity();
    cy.findByRole('main').findByRole('link', { name: 'Find songs' }).click();
    cy.atPath('/songs');
  });

  it('UT-PL-01-L1 Full', { tags: ['@p3', '@limit'] }, () => {
    fresh().then((me) => {
      api.playlist(me, `Full ${data().run}`).then((p) => {
        api.fill(me, p.id, 20);
        cy.fastLogin(me, `/playlists/${p.id}`);
        playlistPage.capacity().should('have.text', '20 / 20 songs');
        cy.findByRole('main')
          .contains(/^Full$/)
          .should('be.visible');
      });
    });
  });

  it('UT-PL-01-L2 Seed playlist over the limit', { tags: ['@p3', '@limit', '@seed'] }, () => {
    const { admin } = data();
    cy.fastLogin(admin, '/');
    homePage.mine
      .cards()
      .should('not.be.empty')
      .then(([first]) => {
        homePage.mine.link(first.name).click();
        playlistPage.capacity().should(($c) => expect(Number(textOf($c).split(' ')[0])).to.be.greaterThan(20));
        cy.findByRole('main')
          .contains(/^Full$/)
          .should('be.visible');
        playlistPage.capacity().then(($c) => {
          const n = Number(textOf($c).split(' ')[0]);
          if (n > 100)
            cy.findByRole('main')
              .contains(`… and ${n - 100} more songs`)
              .should('be.visible');
        });
      });
  });
});
