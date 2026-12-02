// UT-EDIT-01 Edit details (UI-Test-Design.md §11.10, F8, D-09, BR-15, US-18).
// Who: fresh with P = Draft {run}, description "Old notes." · Start: /playlists/{P}
import { data, fresh, api } from '../../support/data.js';
import { toast, discardDialog, textOf } from '../../pages/components.js';
import { playlistPage } from '../../pages/screens.js';

const form = playlistPage.editDialog;
const draft = () => `Draft ${data().run}`;

/** fresh with P, its page open. Yields `{ me, p }`. */
function openDraft() {
  return fresh().then((me) =>
    api.playlist(me, draft(), { description: 'Old notes.' }).then((p) => {
      cy.fastLogin(me, `/playlists/${p.id}`);
      playlistPage.heading().should('have.text', draft());
      return cy.wrap({ me, p }, { log: false });
    }),
  );
}

function openDialog() {
  playlistPage.editDetails().click();
  form.dialog().should('be.visible');
}

describe('UT-EDIT-01 Edit details', { tags: '@edit' }, () => {
  it('UT-EDIT-01-H1 Rename', { tags: ['@p1', '@happy'] }, () => {
    openDraft().then(() => {
      openDialog();
      form.fill({ name: `Final ${data().run}` });
      form.submit().click();
      toast.shouldSay('Saved');
      playlistPage.heading().should('have.text', `Final ${data().run}`);
    });
  });

  it('UT-EDIT-01-H2 The dialog on open', { tags: ['@p2', '@happy'] }, () => {
    openDraft().then(() => {
      openDialog();
      form.name().should('have.value', draft());
      form.description().should('have.value', 'Old notes.');
      form.submit().should('be.disabled');
      form
        .note()
        .should(($n) => expect(textOf($n)).to.eq('Public while anyone has it as a favorite, private otherwise.'));
    });
  });

  it('UT-EDIT-01-H3 Change only the description', { tags: ['@p2', '@happy'] }, () => {
    openDraft().then(() => {
      openDialog();
      form.fill({ description: 'New notes.' });
      form.submit().click();
      toast.shouldSay('Saved');
      cy.findByRole('main').contains('New notes.').should('be.visible');
      playlistPage.heading().should('have.text', draft());
    });
  });

  it('UT-EDIT-01-H4 Clear the description', { tags: ['@p2', '@happy'] }, () => {
    openDraft().then(({ me }) => {
      openDialog();
      form.description().clear();
      form.submit().click();
      toast.shouldSay('Saved');
      cy.findByRole('main').contains('Old notes.').should('not.exist');
      playlistPage.owner(me.displayName).next().should('not.match', 'p');
    });
  });

  it('UT-EDIT-01-H5 From the ⋯ menu', { tags: ['@p2', '@happy'] }, () => {
    openDraft().then(() => {
      playlistPage.more(draft()).click();
      playlistPage.menuItem('Edit details').click();
      form.dialog().should('be.visible');
      form.name().should('have.value', draft());
    });
  });

  it('UT-EDIT-01-H6 Discard changes', { tags: ['@p2', '@happy'] }, () => {
    const discard = discardDialog('Discard your changes?');
    openDraft().then(() => {
      openDialog();
      form.fill({ name: 'Changed my mind' });
      form.cancel().click();
      discard.discard();
      form.dialog().should('not.exist');
      playlistPage.heading().should('have.text', draft());
    });
  });

  it('UT-EDIT-01-H7 Keep editing', { tags: ['@p2', '@happy'] }, () => {
    const discard = discardDialog('Discard your changes?');
    openDraft().then(() => {
      openDialog();
      form.fill({ name: 'Still editing' });
      form.name().type('{esc}');
      discard.keepEditing();
      form.name().should('have.value', 'Still editing');
    });
  });

  it('UT-EDIT-01-E1 Nothing changed', { tags: ['@p2', '@empty'] }, () => {
    openDraft().then(() => {
      openDialog();
      form.fill({ name: draft() });
      form.submit().should('be.disabled');
    });
  });

  it('UT-EDIT-01-E2 Blank name', { tags: ['@p2', '@empty'] }, () => {
    openDraft().then(() => {
      openDialog();
      form.fill({ name: '   ' });
      form.submit().should('be.disabled');
    });
  });

  it('UT-EDIT-01-I1 Name max length', { tags: ['@p2', '@invalid'] }, () => {
    openDraft().then(() => {
      openDialog();
      form.name().clear().type('n'.repeat(130), { delay: 0 });
      form.name().invoke('val').should('have.length', 120);
    });
  });

  it('UT-EDIT-01-P1 Changed meanwhile', { tags: ['@p3', '@stale', '@known-issue', '@F-03'] }, () => {
    const { run } = data();
    openDraft().then(({ me, p }) => {
      openDialog();
      api.rename(me, p.id, `Renamed ${run}`);
      form.fill({ name: `Mine ${run}` });
      form.submit().click();
      form
        .formError()
        .should('have.text', 'This playlist changed while you were editing. Check the details and save again.');
      form.name().should('have.value', `Renamed ${run}`);
      form.submit().should('be.disabled');
    });
  });

  it('UT-EDIT-01-F1 Not for visitors', { tags: ['@p2', '@role'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.stranger, `/playlists/${pl.public.id}`);
    playlistPage.heading().should('have.text', pl.public.name);
    cy.findByRole('button', { name: 'Edit details' }).should('not.exist');
  });
});
