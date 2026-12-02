// UT-X Cross-cutting tests (UI-Test-Design.md §12).
import { data, fresh, api } from '../../support/data.js';
import { toast, AddMenu, textOf } from '../../pages/components.js';
import { playlistPage, homePage, profilePage, loginPage, songsPage } from '../../pages/screens.js';

/**
 * Collects console.error calls of the app from its next page load on. (Chrome's SEVERE log isn't
 * readable from the test; an uncaught exception fails a Cypress test by itself.)
 */
function watchConsoleErrors() {
  const errors = [];
  cy.on('window:before:load', (win) => {
    const original = win.console.error.bind(win.console);
    win.console.error = (...args) => {
      errors.push(args.map(String).join(' '));
      original(...args);
    };
  });
  return errors;
}

const SCREENS = [
  ['/login', 'anon'],
  ['/signup', 'anon'],
  ['/', 'me'],
  ['/songs', 'me'],
  ['/songs?q=come+together', 'me'],
  ['/discover', 'me'],
  ['playlist', 'owner'],
  ['playlist', 'visitor'],
  ['/u/{me}', 'me'],
];

describe('UT-X Cross-cutting tests', { tags: '@x' }, () => {
  it('UT-X-01 No console errors', { tags: ['@p2', '@happy'] }, () => {
    const errors = watchConsoleErrors();
    fresh().then((me) => {
      const { users, pl } = data();
      for (const [screen, who] of SCREENS) {
        const path = screen === 'playlist' ? `/playlists/${pl.public.id}` : screen.replace('{me}', me.username);
        const user = who === 'anon' ? null : who === 'owner' ? users.owner : who === 'visitor' ? users.stranger : me;
        cy.clearAllSessionStorage();
        if (user) cy.fastLogin(user, path);
        else cy.visit(path);
        cy.findByRole('heading', { level: 1 }).should('be.visible');
        cy.findByRole('main').find('[aria-busy="true"]').should('not.exist');
        cy.then(() => expect(errors, `console errors on ${screen} (${who})`).to.deep.eq([]));
      }
    });
  });

  it('UT-X-02 Reload on any route', { tags: ['@p3', '@happy', '@prodimage'] }, () => {
    const prod = Cypress.expose('PROD_IMAGE_URL');
    fresh().then((me) => {
      cy.fastLogin(me, '/songs?q=abc', { base: prod });
      for (const path of ['/songs?q=abc', '/discover', `/playlists/${data().pl.public.id}`, `/u/${me.username}`]) {
        cy.visit(`${prod}${path}`);
        cy.reload();
        cy.findByRole('heading', { level: 1 }).should('be.visible');
        cy.contains('404 Not Found').should('not.exist');
      }
    });
  });

  it('UT-X-03 Markup never runs', { tags: ['@p2', '@invalid'] }, () => {
    const name = `<img src=x onerror=alert(1)> ${data().run}`;
    const description = '<script>alert(2)</script>';
    cy.on('window:alert', (text) => {
      throw new Error(`An alert ran (${text}): markup was executed`);
    });
    fresh().then((me) =>
      api.playlist(me, name, { description }).then((p) => {
        api.favorite(me, p.id);
        cy.fastLogin(me, `/playlists/${p.id}`);
        playlistPage.heading().should('have.text', name);
        cy.findByRole('main').contains(description).should('be.visible');
        cy.findByRole('main').find('img[src="x"]').should('not.exist');
        cy.visit('/');
        homePage.favorites.names().should('deep.eq', [name]);
        cy.visit('/songs?q=come+together');
        const menu = new AddMenu('Come Together');
        songsPage.results
          .row('Come Together', 'The Beatles')
          .findByRole('button', { name: 'Add Come Together to a playlist' })
          .click();
        menu.entry(name).should('be.visible');
        cy.realPress('Escape');
        profilePage.visit(me.username);
        profilePage.favorites.names().should('deep.eq', [name]);
        cy.get('img[src="x"]').should('not.exist');
      }),
    );
  });

  it('UT-X-04 Toast timing', { tags: ['@p2', '@happy'] }, () => {
    const { pl } = data();
    fresh().then((me) => {
      cy.fastLogin(me, `/playlists/${pl.public.id}`);
      playlistPage.favorite().click();
      toast.shouldSay(`Added ${pl.public.name} to favorites · 1 of 5`).then(() => {
        const shownAt = Date.now();
        // Gone after 5 s (± 1 s) without interaction: still there at 4 s, gone by 6 s.
        // eslint-disable-next-line cypress/no-unnecessary-waiting -- a time window is what this checks (or a poll interval)
        cy.wait(4_000);
        toast.current().should('exist');
        toast
          .shouldBeGone({ timeout: 2_000 })
          .then(() => expect(Date.now() - shownAt, 'shown for').to.be.within(4_000, 6_000));
      });
      // It stays while the pointer is over it.
      playlistPage.favorite().click();
      toast.current().realHover();
      // eslint-disable-next-line cypress/no-unnecessary-waiting -- a time window is what this checks (or a poll interval)
      cy.wait(7_000);
      toast.current().should('exist');
    });
  });

  it('UT-X-05 Cold start', { tags: ['@p2', '@happy'] }, () => {
    const started = Date.now();
    loginPage.visit();
    loginPage.heading().should('be.visible', { timeout: 30_000 });
    cy.then(() => expect(Date.now() - started, 'first page load (ms)').to.be.below(30_000));
  });

  it('UT-X-06 Security headers', { tags: ['@p3', '@happy', '@prodimage'] }, () => {
    const prod = Cypress.expose('PROD_IMAGE_URL');
    cy.request(`${prod}/`).then((r) => {
      expect(r.headers['x-frame-options']).to.eq('DENY');
      expect(r.headers['x-content-type-options']).to.eq('nosniff');
      expect(r.headers['referrer-policy']).to.eq('strict-origin-when-cross-origin');
    });
    cy.request(`${prod}/healthz`).then((r) => {
      expect(r.status).to.eq(200);
      expect(textOf(Cypress.$(`<div>${r.body}</div>`))).to.eq('ok');
    });
  });
});
