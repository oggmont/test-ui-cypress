// UT-RESP-01 Phone layout (UI-Test-Design.md §11.14). Viewport 390 × 844, phone · Who: fresh · Start: /
import { data, fresh } from '../../support/data.js';
import { PHONE, DESKTOP } from '../../support/viewports.js';
import { header, tabBar, AddMenu, PlaylistFormDialog } from '../../pages/components.js';
import { homePage, songsPage, profilePage } from '../../pages/screens.js';

const TABS = [
  ['Songs', () => '/songs'],
  ['Discover', () => '/discover'],
  ['Me', (me) => `/u/${me.username}`],
];

/** The page doesn't scroll sideways. */
const noSidewaysScroll = () =>
  cy
    .window()
    .should((win) => expect(win.document.documentElement.scrollWidth, 'scrollWidth').to.be.at.most(win.innerWidth));

describe('UT-RESP-01 Phone layout', { tags: ['@resp', '@phone'], ...PHONE }, () => {
  it('UT-RESP-01-H1 Tab bar', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      for (const name of ['Home', 'Songs', 'Discover', 'Me']) tabBar.tab(name).should('be.visible');
      cy.findByRole('navigation', { name: 'Main' }).should('not.exist');
      cy.findByRole('button', { name: /^Account menu/ }).should('not.exist');
      header.newPlaylist().should('be.visible');
    });
  });

  it('UT-RESP-01-H2 Tabs navigate', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      for (const [name, path] of TABS) {
        tabBar.tab(name).click();
        cy.atPath(path(me));
        tabBar.tab(name).should('have.attr', 'aria-current', 'page');
      }
    });
  });

  it('UT-RESP-01-H3 Two-line song rows', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.random.shouldHaveRows(20);
      songsPage.random.songs().should((songs) => {
        for (const s of songs)
          expect(s.sub, `${s.title}: second line`).to.eq([s.artist, s.album].filter(Boolean).join(' · '));
      });
      // The second line is shown; the Artist and Album columns and their headers aren't.
      songsPage.random.rows().first().find('[role="cell"]').eq(1).find('b').next().should('be.visible');
      songsPage.random.rows().first().find('[role="cell"]').eq(2).should('not.be.visible');
      cy.findByRole('columnheader', { name: 'Artist' }).should('not.exist');
      cy.findByRole('columnheader', { name: 'Album' }).should('not.exist');
    });
  });

  it('UT-RESP-01-H4 Add menu as a bottom sheet', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/songs');
      songsPage.random
        .titles()
        .should('not.be.empty')
        .then(([title]) => {
          const menu = new AddMenu(title);
          songsPage.random.addButton(title).click();
          menu.label().should('be.visible');
          cy.window().then((win) => {
            menu.menu().should(($m) => {
              const box = $m[0].getBoundingClientRect();
              expect(Math.abs(box.bottom - win.innerHeight), 'bottom edge at the bottom').to.be.at.most(1);
              expect(box.left, 'left').to.be.at.most(1);
              expect(box.right, 'right').to.be.at.least(win.innerWidth - 1);
            });
          });
          // A tap above it (on the scrim) closes it.
          cy.get('body').realClick({ x: 195, y: 40 });
          menu.shouldBeClosed();
        });
    });
  });

  it('UT-RESP-01-H5 Full-screen dialog', { tags: ['@p2', '@happy'] }, () => {
    const form = new PlaylistFormDialog('New playlist');
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      homePage.greeting().should('be.visible');
      header.newPlaylist().click();
      cy.window().then((win) => {
        form.dialog().should(($d) => {
          const box = $d[0].getBoundingClientRect();
          expect(Math.round(box.width), 'width').to.eq(win.innerWidth);
          expect(Math.round(box.height), 'height').to.eq(win.innerHeight);
        });
      });
    });
  });

  it('UT-RESP-01-H6 Log out on my profile', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/');
      tabBar.tab('Me').click();
      profilePage.logOut().should('be.visible');
    });
  });

  it('UT-RESP-01-H7 No sideways scroll', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      const routes = ['/', '/songs', '/discover', `/u/${me.username}`, `/playlists/${data().pl.public.id}`];
      cy.fastLogin(me, '/');
      for (const route of routes) {
        cy.visit(route);
        cy.findByRole('heading', { level: 1 }).should('be.visible');
        noSidewaysScroll();
      }
    });
  });

  it('UT-RESP-01-F1 No tab bar signed out', { tags: ['@p2', '@role'] }, () => {
    cy.visit(`/playlists/${data().pl.public.id}`);
    cy.findByRole('heading', { level: 1 }).should('have.text', data().pl.public.name);
    cy.findByRole('navigation', { name: 'Tabs' }).should('not.exist');
  });

  it('UT-RESP-01-F2 Log out only on phones', { tags: ['@p2', '@role'], ...DESKTOP }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, `/u/${me.username}`);
      profilePage.heading().should('have.text', me.displayName);
      cy.findByRole('main').findByRole('button', { name: 'Log out' }).should('not.exist');
      header.accountMenu().should('be.visible');
    });
  });
});
