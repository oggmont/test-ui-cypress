// UT-PROF-02 Someone else's profile (UI-Test-Design.md §11.12, BR-06, D-05, US-16).
// Who: stranger · Start: /u/t{run}.fan
import { data } from '../../support/data.js';
import { guestHeader, loginPrompt, textOf } from '../../pages/components.js';
import { profilePage } from '../../pages/screens.js';

const favs = profilePage.favorites;

function openFanAs(user) {
  const { fan } = data().users;
  if (user) cy.fastLogin(user, `/u/${fan.username}`);
  else profilePage.visit(fan.username);
  profilePage.heading().should('have.text', 'Ben Carter');
}

describe("UT-PROF-02 Someone else's profile", { tags: '@prof' }, () => {
  it('UT-PROF-02-H1 Their favorites, A–Z', { tags: ['@p1', '@happy'] }, () => {
    const { pl, users } = data();
    openFanAs(users.stranger);
    profilePage.count().should(($c) => expect(textOf($c)).to.eq('public, A–Z'));
    favs.cards().should((cards) => {
      expect(cards.map((c) => c.name)).to.deep.eq([pl.fanned.name, pl.public.name]);
      for (const c of cards) expect(c.meta).to.match(/^by Ana García/);
    });
    favs.shouldHaveNoEmptySlots();
  });

  it('UT-PROF-02-H2 Favorites are public to everyone', { tags: ['@p2', '@happy'] }, () => {
    const { users } = data();
    openFanAs(users.stranger);
    favs
      .names()
      .should('not.be.empty')
      .then((seen) => {
        cy.clearAllSessionStorage();
        cy.fastLogin(users.fan, `/u/${users.fan.username}`);
        favs.names().should('deep.eq', seen);
      });
  });

  it('UT-PROF-02-H3 Open a favorite', { tags: ['@p2', '@happy'] }, () => {
    const { pl, users } = data();
    openFanAs(users.stranger);
    favs.link(pl.fanned.name).click();
    cy.atPath(`/playlists/${pl.fanned.id}`);
  });

  it('UT-PROF-02-H4 Signed out', { tags: ['@p2', '@happy'] }, () => {
    const { pl } = data();
    openFanAs(null);
    guestHeader.logIn().should('be.visible');
    favs.names().should('deep.eq', [pl.fanned.name, pl.public.name]);
    favs.heart(pl.public.name).click();
    loginPrompt.dialog().should('be.visible');
  });

  it('UT-PROF-02-F1 No owner controls', { tags: ['@p2', '@role'] }, () => {
    openFanAs(data().users.stranger);
    favs.list().should('be.visible');
    cy.findByRole('button', { name: 'Edit profile' }).should('not.exist');
    cy.findByRole('main').findByRole('button', { name: 'Log out' }).should('not.exist');
    favs.shouldHaveNoEmptySlots();
  });

  it('UT-PROF-02-E1 No favorites', { tags: ['@p2', '@empty'] }, () => {
    const { users } = data();
    cy.fastLogin(users.fan, `/u/${users.stranger.username}`);
    cy.findByRole('main').contains("Kenji hasn't picked any favorites yet").should('be.visible');
  });

  it('UT-PROF-02-N1 No such person', { tags: ['@p2', '@notfound'] }, () => {
    const { users, missing } = data();
    cy.fastLogin(users.stranger, `/u/${missing}`);
    cy.findByRole('main').contains(`There's no one called @${missing} here.`).should('be.visible');
  });
});
