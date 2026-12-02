// UT-CRE-01 Create a playlist from the header (UI-Test-Design.md §11.7, F3, BR-02, BR-10).
// Who: fresh · Start: /
import { data, fresh, api } from '../../support/data.js';
import { block } from '../../support/network.js';
import { header, toast, PlaylistFormDialog, discardDialog, textOf } from '../../pages/components.js';
import { homePage, playlistPage } from '../../pages/screens.js';

const form = new PlaylistFormDialog('New playlist');
const LIMIT = 'You have 20 playlists, the most allowed. Delete one to make a new one.';

function openDialog(me) {
  cy.fastLogin(me, '/');
  homePage.greeting().should('be.visible');
  header.newPlaylist().click();
  form.dialog().should('be.visible');
}

describe('UT-CRE-01 Create a playlist from the header', { tags: '@cre' }, () => {
  it('UT-CRE-01-H1 Create with name and description', { tags: ['@p1', '@happy'] }, () => {
    const name = `Sunday ${data().run}`;
    fresh().then((me) => {
      openDialog(me);
      form.fill({ name, description: 'Coffee and vinyl.' });
      form.submit().click();
      toast.shouldSay(`Created ${name}`);
      cy.atPath(/^\/playlists\/\d+$/);
      playlistPage.heading().should('have.text', name);
      cy.findByRole('main').contains('Coffee and vinyl.').should('be.visible');
      playlistPage.badge().should(($b) => expect(textOf($b)).to.eq('Private playlist · only you'));
      playlistPage.empty('No songs yet').should('be.visible');
    });
  });

  it('UT-CRE-01-H2 Name only', { tags: ['@p2', '@happy'] }, () => {
    const name = `Bare ${data().run}`;
    fresh().then((me) => {
      openDialog(me);
      form.fill({ name });
      form.submit().click();
      playlistPage.heading().should('have.text', name);
      // No description: the owner link is followed directly by the meta line.
      playlistPage.owner(me.displayName).next().should('not.match', 'p');
    });
  });

  it('UT-CRE-01-H3 The dialog on open', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      openDialog(me);
      form.name().should('have.focus');
      form.submit().should('be.disabled');
      form
        .note()
        .should(($n) =>
          expect(textOf($n)).to.eq(
            'Private: only you can see it. Favorite it to make it public. You have 0 of 20 playlists.',
          ),
        );
    });
  });

  it('UT-CRE-01-H4 Counters', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      openDialog(me);
      form.name().type('Sunday Morning');
      form.counter('14/120').should('exist');
      form.counter('0/2000').should('exist');
    });
  });

  it('UT-CRE-01-H5 Cancel an empty form', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      openDialog(me);
      form.cancel().click();
      form.dialog().should('not.exist');
      cy.findByRole('alertdialog').should('not.exist');
    });
  });

  it('UT-CRE-01-H6 Keep editing', { tags: ['@p2', '@happy'] }, () => {
    const discard = discardDialog('Discard this playlist?');
    fresh().then((me) => {
      openDialog(me);
      form.name().type('Half typed');
      form.name().type('{esc}');
      discard.dialog().should('contain.text', 'What you typed will be lost.');
      discard.keepEditing();
      form.name().should('have.value', 'Half typed');
    });
  });

  it('UT-CRE-01-H7 Discard', { tags: ['@p2', '@happy'] }, () => {
    const discard = discardDialog('Discard this playlist?');
    fresh().then((me) => {
      openDialog(me);
      form.name().type('Never mind');
      form.close().click();
      discard.discard();
      form.dialog().should('not.exist');
      homePage.count('Your other playlists').should(($c) => expect(textOf($c)).to.eq('0 of 20'));
    });
  });

  it('UT-CRE-01-E1 Name required', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      openDialog(me);
      form.description().type('Only a description');
      form.submit().should('be.disabled');
    });
  });

  it('UT-CRE-01-E2 Name only spaces', { tags: ['@p2', '@empty'] }, () => {
    fresh().then((me) => {
      openDialog(me);
      form.name().type('   ');
      form.submit().should('be.disabled');
    });
  });

  it('UT-CRE-01-I1 Name max length', { tags: ['@p2', '@invalid'] }, () => {
    fresh().then((me) => {
      openDialog(me);
      form.name().type('n'.repeat(130), { delay: 0 });
      form.name().invoke('val').should('have.length', 120);
      form.counter('120/120').should('exist');
    });
  });

  it('UT-CRE-01-I2 Markup in the name', { tags: ['@p2', '@invalid'] }, () => {
    const name = `<img src=x onerror=alert(1)> ${data().run}`;
    cy.on('window:alert', () => {
      throw new Error('An alert ran: markup was executed');
    });
    fresh().then((me) => {
      openDialog(me);
      form.fill({ name });
      form.submit().click();
      playlistPage.heading().should('have.text', name);
      playlistPage.heading().find('img').should('not.exist');
    });
  });

  it('UT-CRE-01-L1 At 20 playlists', { tags: ['@p3', '@limit'] }, () => {
    fresh().then((me) => {
      api.playlistsUpTo(me, 20);
      cy.fastLogin(me, '/');
      homePage.count('Your other playlists').should(($c) => expect(textOf($c)).to.eq('20 of 20'));
      header.newPlaylist().should('have.attr', 'aria-disabled', 'true').and('have.attr', 'title', LIMIT);
      header.newPlaylist().click();
      form.dialog().should('not.exist');
    });
  });

  it('UT-CRE-01-L2 20th made elsewhere', { tags: ['@p3', '@limit'] }, () => {
    const { run } = data();
    fresh().then((me) => {
      api.playlistsUpTo(me, 19);
      openDialog(me);
      api.playlist(me, `Elsewhere ${run}`);
      form.fill({ name: `Late ${run}` });
      form.submit().click();
      form.dialog().should('contain.text', LIMIT);
      api.ownedPlaylists(me).should((pls) => {
        expect(pls).to.have.length(20);
        expect(pls.map((p) => p.name)).not.to.include(`Late ${run}`);
      });
    });
  });

  it('UT-CRE-01-R1 Create fails', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    const name = `X ${data().run}`;
    fresh().then((me) => {
      openDialog(me);
      form.fill({ name });
      block({ method: 'POST', pathname: '/api/v1/playlists' });
      form.submit().click();
      form.formError().should('have.text', "Can't reach the server. Check your connection.");
      form.name().should('have.value', name);
    });
  });
});
