// UT-PROF-01 My profile (UI-Test-Design.md §11.12, BR-06, D-05, US-16).
// Who: owner (read-only) or fresh · Start: /u/{username}
import { data, fresh, api } from '../../support/data.js';
import { block } from '../../support/network.js';
import { toast, textOf } from '../../pages/components.js';
import { profilePage } from '../../pages/screens.js';

const favs = profilePage.favorites;

describe('UT-PROF-01 My profile', { tags: '@prof' }, () => {
  it('UT-PROF-01-H1 My profile', { tags: ['@p1', '@happy'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.owner, `/u/${users.owner.username}`);
    profilePage.heading().should('have.text', 'Ana García');
    profilePage.avatarInitials().should('have.text', 'AG');
    profilePage.handle().should(($h) => expect(textOf($h)).to.eq(`@${users.owner.username} · Mexico`));
    profilePage.editProfile().should('have.attr', 'aria-disabled', 'true');
    cy.findByRole('main')
      .contains(/^Coming after v1$/)
      .should('be.visible');
    profilePage.count().should(($c) => expect(textOf($c)).to.eq('1 of 5 · public, A–Z'));
    favs
      .cards()
      .should('deep.eq', [{ name: pl.public.name, meta: 'by you · 3 songs', href: `/playlists/${pl.public.id}` }]);
    favs.emptySlots().should('have.length', 4);
  });

  it('UT-PROF-01-H2 No country', { tags: ['@p2', '@happy'] }, () => {
    const { stranger } = data().users;
    cy.fastLogin(stranger, `/u/${stranger.username}`);
    profilePage.heading().should('have.text', 'Kenji Watanabe');
    profilePage.handle().should(($h) => expect(textOf($h)).to.eq(`@${stranger.username}`));
  });

  it('UT-PROF-01-H3 Unfavorite from my profile', { tags: ['@p2', '@happy'] }, () => {
    const name = `Mine ${data().run}`;
    fresh().then((me) => {
      api.playlist(me, name).then((p) => api.favorite(me, p.id));
      cy.fastLogin(me, `/u/${me.username}`);
      favs.emptySlots().should('have.length', 4);
      favs.heart(name).should('have.attr', 'aria-label', `Remove ${name} from favorites`).click();
      toast.shouldSay(`${name} is now private`);
      toast.undo().should('be.visible');
      favs.emptySlots().should('have.length', 5);
      favs.names().should('deep.eq', []);
    });
  });

  it('UT-PROF-01-E1 No favorites', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, `/u/${me.username}`);
      profilePage.count().should(($c) => expect(textOf($c)).to.eq('0 of 5 · public, A–Z'));
      favs.emptySlots().should('have.length', 5);
    });
  });

  it('UT-PROF-01-R1 Profile fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, `/u/${me.username}`);
      profilePage.heading().should('have.text', me.displayName);
      block({ method: 'GET', url: /\/api\/v1\/users\/[^/?]+/ });
      cy.reload();
      profilePage.error().should('contain.text', "Couldn't load this profile.");
      profilePage.error().findByRole('button', { name: 'Try again' }).should('be.visible');
    });
  });
});
