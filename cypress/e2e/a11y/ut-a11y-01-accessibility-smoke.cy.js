// UT-A11Y-01 Accessibility smoke (UI-Test-Design.md §11.15). P3. axe-core on each screen and dialog.
// The signed-in screens carry F-04 (the Account menu's name) and F-05 (avatar contrast): see
// docs/FINDINGS.md. Anonymous screens have neither, so they must be clean.
import { data, fresh, api } from '../../support/data.js';
import { expectNoSeriousViolations } from '../../support/a11y.js';
import { header, loginPrompt, replaceDialog, fieldError } from '../../pages/components.js';
import { loginPage, playlistPage, homePage } from '../../pages/screens.js';

/** Open `path` as `who` ('anon', 'fresh', 'owner', 'visitor'), wait for its h1, run axe. */
function screen(path, who) {
  const open = (user) => {
    if (user) cy.fastLogin(user, path);
    else cy.visit(path);
    cy.findByRole('heading', { level: 1 }).should('be.visible');
    expectNoSeriousViolations(`${path} (${who})`);
  };
  if (who === 'anon') open(null);
  else if (who === 'owner') open(data().users.owner);
  else if (who === 'visitor') open(data().users.stranger);
  else fresh().then((me) => open(me));
}

// Tags are written out on every test (not in a variable): selection and coverage read them statically.
// Signed in: F-04 and F-05. In a dialog the modal hides the header from assistive tech: only F-05.

describe('UT-A11Y-01 Accessibility smoke', { tags: '@a11y' }, () => {
  it('UT-A11Y-01-H1 No serious violations [/login]', { tags: ['@p3', '@happy', '@a11y'] }, () =>
    screen('/login', 'anon'),
  );
  it('UT-A11Y-01-H1 No serious violations [/signup]', { tags: ['@p3', '@happy', '@a11y'] }, () =>
    screen('/signup', 'anon'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [/]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () => screen('/', 'fresh'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [/songs]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () => screen('/songs', 'fresh'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [/songs?q=come+together]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () => screen('/songs?q=come+together', 'fresh'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [/discover]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () => screen('/discover', 'fresh'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [playlist, owner]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () => screen(`/playlists/${data().pl.public.id}`, 'owner'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [playlist, visitor]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () => screen(`/playlists/${data().pl.public.id}`, 'visitor'),
  );
  it(
    'UT-A11Y-01-H1 No serious violations [/u/{me}]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-04', '@F-05'] },
    () =>
      fresh().then((me) => {
        cy.fastLogin(me, `/u/${me.username}`);
        cy.findByRole('heading', { level: 1 }).should('have.text', me.displayName);
        expectNoSeriousViolations('/u/{me}');
      }),
  );

  it(
    'UT-A11Y-01-H1 No serious violations [New playlist dialog]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-05'] },
    () =>
      fresh().then((me) => {
        cy.fastLogin(me, '/');
        header.newPlaylist().click();
        cy.findByRole('dialog', { name: 'New playlist' }).should('be.visible');
        expectNoSeriousViolations('New playlist dialog');
      }),
  );

  it(
    'UT-A11Y-01-H1 No serious violations [Edit details dialog]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-05'] },
    () =>
      fresh().then((me) =>
        api.playlist(me, `Draft ${data().run}`).then((p) => {
          cy.fastLogin(me, `/playlists/${p.id}`);
          playlistPage.editDetails().click();
          cy.findByRole('dialog', { name: 'Edit details' }).should('be.visible');
          expectNoSeriousViolations('Edit details dialog');
        }),
      ),
  );

  it(
    'UT-A11Y-01-H1 No serious violations [Replace dialog]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-05'] },
    () =>
      fresh().then((me) => {
        api.fiveFavorites(me);
        api.playlist(me, `F ${data().run}`).then((f) => {
          cy.fastLogin(me, `/playlists/${f.id}`);
          playlistPage.favorite().click();
          replaceDialog.dialog().should('be.visible');
          expectNoSeriousViolations('Replace dialog');
        });
      }),
  );

  // Signed out, but the page shows the owner's avatar: F-05 can show here too.
  it(
    'UT-A11Y-01-H1 No serious violations [Log in to favorite dialog]',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-05'] },
    () => {
      playlistPage.visit(data().pl.public.id);
      playlistPage.favorite().click();
      loginPrompt.dialog().should('be.visible');
      expectNoSeriousViolations('Log in to favorite dialog');
    },
  );

  it('UT-A11Y-01-H2 Hearts are named toggles', { tags: ['@p3', '@happy', '@a11y'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/discover');
      cy.findByRole('list', { name: 'Playlists' }).find('a[title]').should('exist');
      cy.findByRole('list', { name: 'Playlists' })
        .find('[role="listitem"]')
        .each(($card) => {
          const name = $card.find('a[title]').attr('title');
          cy.wrap($card)
            .findByRole('button', { name: new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) })
            .should('have.attr', 'aria-pressed');
        });
    });
  });

  it(
    'UT-A11Y-01-H3 Dialogs trap and return focus',
    { tags: ['@p3', '@happy', '@a11y', '@known-issue', '@F-06'] },
    () => {
      fresh().then((me) => {
        cy.fastLogin(me, '/');
        homePage.greeting().should('be.visible');
        header.newPlaylist().click();
        cy.findByRole('dialog', { name: 'New playlist' }).as('dialog').should('be.visible');
        for (let i = 0; i < 10; i += 1) {
          cy.realPress('Tab');
          cy.focused().then(($f) =>
            cy
              .get('@dialog')
              .should(($d) => expect($d[0].contains($f[0]), `Tab ${i + 1} stays in the dialog`).to.eq(true)),
          );
        }
        cy.realPress('Escape');
        cy.findByRole('dialog', { name: 'New playlist' }).should('not.exist');
        header.newPlaylist().should('have.focus');
      });
    },
  );

  it('UT-A11Y-01-H4 Errors are linked', { tags: ['@p3', '@happy', '@a11y'] }, () => {
    loginPage.visit();
    loginPage.submit().click();
    fieldError(loginPage.username()).should('have.text', 'Enter your username or email.');
    fieldError(loginPage.password()).should('have.text', 'Enter your password.');
  });

  it('UT-A11Y-01-H5 Search count is announced', { tags: ['@p3', '@happy', '@a11y'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      cy.findByRole('searchbox', { name: 'Search songs' }).type('come together');
      cy.findByRole('main').findByRole('status').should('contain.text', 'match').and('contain.text', '“come together”');
    });
  });
});
