// UT-ROLE-01 Collaborators and account roles (UI-Test-Design.md §11.13). collab and seed, P3.
// The UI v1 has no collaborator or admin screens; these cases pin down what it shows today.
import { data } from '../../support/data.js';
import { AddMenu, header, textOf } from '../../pages/components.js';
import { playlistPage, playlistNotFound, songsPage } from '../../pages/screens.js';

function expectVisitorView() {
  const { pl } = data();
  playlistPage.heading().should('have.text', pl.shared.name);
  playlistPage.badge().should(($b) => expect(textOf($b)).to.eq('Playlist'));
  playlistPage.songs(pl.shared.name).addButton('Come Together').should('be.visible');
  cy.findByRole('button', { name: 'More for Come Together' }).should('not.exist');
  cy.findByRole('button', { name: 'Edit details' }).should('not.exist');
  playlistPage.copyLink().should('have.attr', 'aria-disabled', 'true');
}

describe('UT-ROLE-01 Collaborators and account roles', { tags: '@role' }, () => {
  it('UT-ROLE-01-H1 Editor opens a private shared playlist', { tags: ['@p3', '@happy', '@collab'] }, () => {
    cy.fastLogin(data().users.editor, `/playlists/${data().pl.shared.id}`);
    expectVisitorView();
  });

  it('UT-ROLE-01-H2 Viewer opens it too', { tags: ['@p3', '@happy', '@collab'] }, () => {
    cy.fastLogin(data().users.viewer, `/playlists/${data().pl.shared.id}`);
    expectVisitorView();
  });

  it("UT-ROLE-01-H3 Not in the editor's add menu", { tags: ['@p3', '@happy', '@collab'] }, () => {
    const menu = new AddMenu('Come Together');
    cy.fastLogin(data().users.editor, '/songs?q=come+together');
    songsPage.results
      .row('Come Together', 'The Beatles')
      .findByRole('button', { name: 'Add Come Together to a playlist' })
      .click();
    menu.label().should('be.visible');
    menu.message("You don't have a playlist yet.").should('be.visible');
    menu.menu().should('not.contain.text', data().pl.shared.name);
  });

  it('UT-ROLE-01-H4 Admin sees a normal app', { tags: ['@p3', '@happy', '@seed'] }, () => {
    cy.fastLogin(data().admin, '/');
    header
      .main()
      .findAllByRole('link')
      .should(($links) =>
        expect([...$links].map((l) => l.textContent.trim())).to.deep.eq(['Home', 'Songs', 'Discover']),
      );
    header.newPlaylist().should('be.visible');
    header.accountMenu().should('be.visible');
    header
      .bar()
      .findAllByRole('link')
      .should(($links) => expect($links.length, 'links in the header: logo + 3').to.eq(4));
    header
      .openAccountMenu()
      .findAllByRole('menuitem')
      .should(($items) => expect([...$items].map((i) => i.textContent.trim())).to.deep.eq(['My profile', 'Log out']));
  });

  it("UT-ROLE-01-N1 Admin can't open someone else's private playlist", { tags: ['@p3', '@notfound', '@seed'] }, () => {
    cy.fastLogin(data().admin, `/playlists/${data().pl.private.id}`);
    playlistNotFound.expect();
  });
});
