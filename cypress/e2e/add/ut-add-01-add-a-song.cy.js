// UT-ADD-01 Add a song to a playlist (UI-Test-Design.md §11.6, F2, BR-03, BR-09, BR-11).
// Who: fresh · Start: /songs?q=come+together · Data: per case (default: Alpha {run}, Beta {run}, empty).
// "Open the menu" = Add Come Together to a playlist, on the Come Together / The Beatles row.
import { data, fresh, api, until } from '../../support/data.js';
import { block } from '../../support/network.js';
import { AddMenu, toast } from '../../pages/components.js';
import { songsPage, homePage, playlistPage } from '../../pages/screens.js';

const SONG = 'Come Together';
const menu = new AddMenu(SONG);

/** fresh with the given playlists (names; default Alpha and Beta). Yields `{ me, pls: { name: playlist } }`. */
function arrange(names) {
  const { run } = data();
  const wanted = names ?? [`Alpha ${run}`, `Beta ${run}`];
  return fresh().then((me) => {
    const pls = {};
    for (const name of wanted) api.playlist(me, name).then((p) => (pls[name] = p));
    return cy.wrap({ me, pls }, { log: false });
  });
}

/** Open /songs?q=come+together signed in, and open the menu of the Beatles' song. */
function openMenu(me) {
  cy.fastLogin(me, '/songs?q=come+together');
  return reopen();
}

function reopen() {
  songsPage.results
    .row(SONG, 'The Beatles')
    .findByRole('button', { name: `Add ${SONG} to a playlist` })
    .click();
  menu.label().should('be.visible');
  return menu;
}

const eight = (run) => ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta', 'Eta', 'Theta'].map((n) => `${n} ${run}`);

describe('UT-ADD-01 Add a song to a playlist', { tags: '@add' }, () => {
  it('UT-ADD-01-H1 Add to a playlist', { tags: ['@p1', '@happy'] }, () => {
    const { run } = data();
    arrange().then(({ me, pls }) => {
      openMenu(me).pick(`Beta ${run}`);
      menu.shouldBeClosed();
      toast.shouldSay(`Added “${SONG}” to Beta ${run}`);
      toast.undo().should('be.visible');
      playlistPage.visit(pls[`Beta ${run}`].id);
      playlistPage.songs(`Beta ${run}`).titles().should('deep.eq', [SONG]);
    });
  });

  it('UT-ADD-01-H2 What the menu shows', { tags: ['@p2', '@happy'] }, () => {
    const { run } = data();
    arrange().then(({ me }) => {
      openMenu(me);
      menu.label().should('have.text', `Add “${SONG}” to`);
      menu.list('All playlists (A–Z)').should('deep.eq', [
        { name: `Alpha ${run}`, status: '0/20', disabled: false },
        { name: `Beta ${run}`, status: '0/20', disabled: false },
      ]);
      menu.newPlaylist().should('be.visible');
      menu.hasNoGroup('Last used');
    });
  });

  it('UT-ADD-01-H3 Already added', { tags: ['@p2', '@happy'] }, () => {
    const { run } = data();
    arrange().then(({ me }) => {
      openMenu(me).pick(`Beta ${run}`);
      toast.shouldSay(`Added “${SONG}” to Beta ${run}`);
      reopen();
      menu.status(`Beta ${run}`).should('eq', '✓ Added');
      menu.entry(`Beta ${run}`).should('have.attr', 'aria-disabled', 'true');
    });
  });

  it('UT-ADD-01-H4 Last used first', { tags: ['@p2', '@happy'] }, () => {
    const { run, catalog } = data();
    arrange().then(({ me, pls }) => {
      api.addTracks(me, pls[`Beta ${run}`].id, [catalog.t3]);
      openMenu(me);
      menu.list('Last used').should((items) => expect(items.map((i) => i.name)).to.deep.eq([`Beta ${run}`]));
      menu.list('All playlists (A–Z)').should((items) => expect(items.map((i) => i.name)).to.include(`Beta ${run}`));
    });
  });

  it('UT-ADD-01-H5 A–Z ignores case and accents', { tags: ['@p2', '@happy'] }, () => {
    const { run } = data();
    arrange([`zeta ${run}`, `Álbum ${run}`, `beta ${run}`]).then(({ me }) => {
      openMenu(me);
      menu
        .list('All playlists (A–Z)')
        .should((items) => expect(items.map((i) => i.name)).to.deep.eq([`Álbum ${run}`, `beta ${run}`, `zeta ${run}`]));
    });
  });

  it('UT-ADD-01-H6 Undo', { tags: ['@p2', '@happy'] }, () => {
    const { run } = data();
    arrange().then(({ me, pls }) => {
      openMenu(me).pick(`Beta ${run}`);
      toast.shouldSay(`Added “${SONG}” to Beta ${run}`);
      toast.undo().click();
      toast.shouldSay(`Removed “${SONG}” from Beta ${run}`);
      until(
        () => api.getPlaylist(me, pls[`Beta ${run}`].id),
        (p) => p.track_count === 0,
        '0 songs',
      );
    });
  });

  it('UT-ADD-01-H7 Filter with 8 or more playlists', { tags: ['@p2', '@happy'] }, () => {
    const { run, catalog } = data();
    arrange(eight(run)).then(({ me, pls }) => {
      // A Last used group exists, so "hidden while filtering" is checked for real.
      api.addTracks(me, pls[`Beta ${run}`].id, [catalog.t3]);
      openMenu(me);
      menu.group('Last used').should('exist');
      menu.filter().should('have.focus').type('beta');
      menu.list().should((items) => expect(items.map((i) => i.name)).to.deep.eq([`Beta ${run}`]));
      menu.hasNoGroup('Last used');
    });
  });

  it('UT-ADD-01-H8 Keyboard', { tags: ['@p3', '@happy'] }, () => {
    const { run } = data();
    arrange().then(({ me }) => {
      cy.fastLogin(me, '/songs?q=come+together');
      const add = () =>
        songsPage.results.row(SONG, 'The Beatles').findByRole('button', { name: `Add ${SONG} to a playlist` });
      add().focus();
      cy.realPress('Enter');
      menu.label().should('be.visible');
      cy.realPress('ArrowDown');
      cy.realPress('Enter');
      toast.shouldSay(new RegExp(`^Added “${SONG}” to (Alpha|Beta) ${run}$`));
      // Esc on an open menu closes it and focus returns to the Add button.
      add().focus();
      cy.realPress('Enter');
      menu.label().should('be.visible');
      cy.realPress('Escape');
      menu.shouldBeClosed();
      add().should('have.focus');
    });
  });

  it('UT-ADD-01-H9 From Home', { tags: ['@p2', '@happy'] }, () => {
    const { run } = data();
    arrange().then(({ me }) => {
      cy.fastLogin(me, '/');
      homePage.songsForYou.shouldHaveRows(6);
      homePage.songsForYou
        .titles()
        .should('not.be.empty')
        .then(([title]) => {
          homePage.songsForYou.openAddMenu(title).pick(`Alpha ${run}`);
          toast.shouldSay(`Added “${title}” to Alpha ${run}`);
        });
    });
  });

  it('UT-ADD-01-E1 No playlists yet', { tags: ['@p2', '@empty'] }, () => {
    arrange([]).then(({ me }) => {
      openMenu(me);
      menu.message("You don't have a playlist yet.").should('be.visible');
      menu.newPlaylist().should('be.visible');
    });
  });

  it('UT-ADD-01-E2 Filter matches nothing', { tags: ['@p2', '@empty'] }, () => {
    arrange(eight(data().run)).then(({ me }) => {
      openMenu(me);
      menu.filter().type('zzz');
      menu.message('No playlists match “zzz”.').should('be.visible');
    });
  });

  it('UT-ADD-01-L1 Full playlist', { tags: ['@p3', '@limit'] }, () => {
    const { run } = data();
    arrange().then(({ me, pls }) => {
      api.fill(me, pls[`Alpha ${run}`].id, 20);
      openMenu(me);
      menu.status(`Alpha ${run}`).should('eq', 'Full');
      menu.entry(`Alpha ${run}`).should('have.attr', 'aria-disabled', 'true');
    });
  });

  it('UT-ADD-01-L2 Full behind the menu', { tags: ['@p3', '@limit'] }, () => {
    const { run, catalog } = data();
    arrange().then(({ me, pls }) => {
      const alpha = pls[`Alpha ${run}`];
      api.fill(me, alpha.id, 19);
      openMenu(me);
      menu.status(`Alpha ${run}`).should('eq', '19/20');
      api.addTracks(me, alpha.id, [catalog.t4]);
      menu.pick(`Alpha ${run}`);
      toast.shouldSay(`Alpha ${run} is full (20 songs). Remove a song or pick another playlist.`);
      until(
        () => api.getPlaylist(me, alpha.id),
        (p) => p.track_count === 20,
        '20 songs',
      );
    });
  });

  it('UT-ADD-01-P1 Playlist changed meanwhile', { tags: ['@p3', '@stale'] }, () => {
    const { run, catalog } = data();
    arrange([]).then(({ me }) => {
      api.playlist(me, `Alpha ${run}`, { tracks: [catalog.t2] }).then((alpha) => {
        openMenu(me);
        menu.status(`Alpha ${run}`).should('eq', '1/20');
        api.touch(me, alpha.id);
        menu.pick(`Alpha ${run}`);
        toast.shouldSay(`Added “${SONG}” to Alpha ${run}`);
        until(
          () => api.getPlaylist(me, alpha.id),
          (p) => p.track_count === 3,
          '3 songs',
        );
      });
    });
  });

  it('UT-ADD-01-R1 Menu list fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    arrange().then(({ me }) => {
      cy.fastLogin(me, '/songs?q=come+together');
      songsPage.results.row(SONG, 'The Beatles').should('exist');
      block({ method: 'GET', pathname: '/api/v1/me/playlists' });
      reopen();
      menu.message("Couldn't load your playlists.").should('be.visible');
      menu.menu().findByRole('button', { name: 'Try again' }).should('be.visible');
    });
  });

  it('UT-ADD-01-R2 Add fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    const { run } = data();
    arrange().then(({ me }) => {
      openMenu(me);
      menu.status(`Alpha ${run}`).should('eq', '0/20');
      block({ method: 'POST', url: /\/api\/v1\/playlists\/\d+\/tracks/ });
      menu.pick(`Alpha ${run}`);
      toast.shouldSay(`Couldn't add “${SONG}” to Alpha ${run}. Can't reach the server. Check your connection.`);
      reopen();
      menu.status(`Alpha ${run}`).should('eq', '0/20');
    });
  });
});
