/**
 * Components shared by several screens (UI-Test-Design.md §7): header, tab bar, toast, song
 * tables, playlist cards, the add menu and the dialogs.
 *
 * Locators, in this order: role + accessible name (Testing Library), label, then text inside a
 * located container (cy.contains). Never a CSS class: CSS Modules hash them on every build. The
 * UI on `main` has no data-testid attributes, so none is used. Testing Library leaves out what
 * is hidden (display:none, aria-hidden), so the header nav and the phone tab bar never mix, and
 * an open modal hides the page behind it, as for a person.
 */

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** An exact-match RegExp for a name, tolerant of the spaces the DOM adds or drops. */
export const exactly = (s) => new RegExp(`^\\s*${escapeRe(s)}\\s*$`);
const clean = (s) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim();
export const textOf = ($el) => clean($el.text());

// ---- header and tab bar ------------------------------------------------------------------------

export const header = {
  bar: () => cy.findByRole('banner'),
  /** Desktop and tablet navigation. */
  main: () => cy.findByRole('navigation', { name: 'Main' }),
  navLink: (name) => header.main().findByRole('link', { name }),
  logo: () => cy.findByRole('link', { name: 'Runlist, Home' }),
  newPlaylist: () => header.bar().findByRole('button', { name: 'New playlist' }),
  // "Account menu, AG": the name also holds the initials it shows (UI-Design.md D-17).
  accountMenu: () => cy.findByRole('button', { name: /^Account menu/ }),
  openAccountMenu() {
    header.accountMenu().click();
    return cy.findByRole('menu');
  },
  myProfile() {
    header.openAccountMenu().findByRole('menuitem', { name: 'My profile' }).click();
  },
  logOut() {
    header.openAccountMenu().findByRole('menuitem', { name: 'Log out' }).click();
  },
};

/** Signed out on a public page. */
export const guestHeader = {
  logo: () => cy.findByRole('link', { name: 'Runlist' }),
  logIn: () => cy.findByRole('banner').findByRole('link', { name: 'Log in' }),
  signUp: () => cy.findByRole('banner').findByRole('link', { name: 'Sign up' }),
};

/** Phone only (under 640 px). */
export const tabBar = {
  nav: () => cy.findByRole('navigation', { name: 'Tabs' }),
  tab: (name) => tabBar.nav().findByRole('link', { name }),
};

/** True when no element with this role and name is shown (Testing Library's view). */
export const absent = (role, name) => cy.findByRole(role, { name }).should('not.exist');

// ---- toast -------------------------------------------------------------------------------------

/**
 * The toast (UI-Design.md § Toasts): one at a time, bottom center, in the Radix region
 * "Notifications (F8)". A replaced toast stays in the DOM for its exit animation, closed.
 */
export const toast = {
  // By its label, not by role: an open modal hides the rest of the page from assistive tech,
  // but the toast is still shown (e.g. an error toast while a confirmation stays open).
  region: () => cy.get('[role="region"][aria-label^="Notifications"]'),
  current: () => toast.region().find('li[data-state="open"]'),
  /** The message, without the action button's text. */
  message: () => toast.current().children('div').first(),
  shouldSay(text) {
    const want = text instanceof RegExp ? text : exactly(text);
    return toast.message().should(($m) => expect(textOf($m)).to.match(want));
  },
  undo: () => toast.current().findByRole('button', { name: 'Undo' }),
  shouldHaveNoUndo: () => toast.current().findByRole('button', { name: 'Undo' }).should('not.exist'),
  shouldBeGone: (options = {}) => toast.region().find('li[data-state="open"]', options).should('not.exist'),
};

// ---- song tables -------------------------------------------------------------------------------

const cellsOf = (row) => [...row.querySelectorAll('[role="cell"]')];
const songOf = (row) => {
  const [number, title, artist, album, time] = cellsOf(row);
  return {
    number: clean(number?.textContent),
    title: clean(title?.querySelector('b')?.textContent),
    sub: clean(title?.querySelector('b')?.nextElementSibling?.textContent),
    artist: clean(artist?.textContent),
    album: clean(album?.textContent),
    time: clean(time?.textContent),
  };
};

/**
 * A song list: `table` named "Songs for you", "Random songs", "Search results" or
 * "Songs in {playlist}". Each song is a `row` of cells: #, title, artist, album, time, action.
 */
export class SongTable {
  constructor(name) {
    this.name = name;
  }

  table() {
    return cy.findByRole('table', { name: this.name });
  }

  /** The song rows (the header row has column headers, not cells). */
  rows() {
    return this.table().find('[role="row"]').filter(':has([role="cell"])');
  }

  /** Yields `[{ number, title, artist, album, time, sub }]`. */
  songs() {
    return this.rows().mapTo(songOf);
  }

  titles() {
    return this.rows().mapTo((row) => songOf(row).title);
  }

  /** The first row whose title (and artist, if given) match. */
  row(title, artist) {
    return this.rows()
      .filter((_, row) => {
        const song = songOf(row);
        return song.title === title && (!artist || song.artist === artist);
      })
      .first();
  }

  columnHeaders() {
    return this.table().findAllByRole('columnheader');
  }

  shouldHaveRows(n) {
    return this.rows().should('have.length', n);
  }

  addButton(title) {
    return this.table()
      .findAllByRole('button', { name: `Add ${title} to a playlist` })
      .first();
  }

  /** Opens the add menu of the song `title` and returns it. */
  openAddMenu(title) {
    this.addButton(title).click();
    return new AddMenu(title);
  }

  /** The owner's ⋯ on a row. */
  rowMenu(title) {
    return this.table()
      .findAllByRole('button', { name: `More for ${title}` })
      .first();
  }
}

// ---- playlist cards ----------------------------------------------------------------------------

/**
 * A grid of playlist cards: a `list` named after its section. A card is a `listitem` with one
 * link (its `title` is the full name; its text is the name, then the meta line) and a heart.
 * Empty favorite slots are links named "Empty favorite slot: find a playlist".
 */
export class CardList {
  constructor(name, scope) {
    this.name = name;
    this.scope = scope;
  }

  list() {
    return (this.scope ? this.scope() : cy).findByRole('list', { name: this.name });
  }

  items() {
    return this.list().find('[role="listitem"]');
  }

  /** The playlist cards (not the empty slots), in order: `[{ name, meta, href }]`. */
  cards() {
    // Read from the list, so an empty list yields [] instead of failing to find a card.
    return this.list().derive(($list) =>
      [...$list.find('a[title]')].map((a) => ({
        name: a.getAttribute('title'),
        meta: clean(a.lastElementChild?.children[1]?.textContent),
        href: a.getAttribute('href'),
      })),
    );
  }

  names() {
    return this.list().derive(($list) => [...$list.find('a[title]')].map((a) => a.getAttribute('title')));
  }

  /** The card's link. */
  link(name) {
    return this.list().find(`a[title="${CSS.escape(name)}"]`);
  }

  card(name) {
    return this.link(name).closest('[role="listitem"]');
  }

  meta(name) {
    return this.link(name).derive(($a) => clean($a[0]?.lastElementChild?.children[1]?.textContent));
  }

  /** The heart: `Favorite {name}` (off) or `Remove {name} from favorites` (on). */
  heart(name) {
    return this.card(name).findByRole('button', {
      name: new RegExp(`^(Favorite ${escapeRe(name)}|Remove ${escapeRe(name)} from favorites)$`),
    });
  }

  emptySlots() {
    return this.list().findAllByRole('link', { name: 'Empty favorite slot: find a playlist' });
  }

  shouldHaveNoEmptySlots() {
    return this.list().findByRole('link', { name: 'Empty favorite slot: find a playlist' }).should('not.exist');
  }
}

/** A section of Home or Profile: a `region` named by its heading. */
export const section = (title) => cy.findByRole('region', { name: title });

// ---- add menu ----------------------------------------------------------------------------------

/**
 * The add menu of a song (UI-Design.md § Add to playlist): `menu` with the label
 * `Add “{song}” to`, groups `Last used` and `All playlists (A–Z)`, a `menuitem` per playlist
 * (name, then its status: `0/20`, `Full`, `✓ Added`) and `New playlist`.
 */
export class AddMenu {
  constructor(song) {
    this.song = song;
  }

  menu() {
    return cy.findByRole('menu');
  }

  label() {
    return this.menu().contains(`Add “${this.song}” to`);
  }

  /** The playlists' entries (not `New playlist`), optionally inside one group. */
  entries(group) {
    const scope = group ? this.group(group) : this.menu();
    return scope.findAllByRole('menuitem').filter((_, el) => el.querySelectorAll(':scope > span').length >= 3);
  }

  /** Yields `[{ name, status, disabled }]` of the entries, in order. */
  list(group) {
    return this.entries(group).mapTo((el) => {
      const spans = el.querySelectorAll(':scope > span');
      return {
        name: clean(spans[1]?.textContent),
        status: clean(spans[2]?.textContent),
        disabled: el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('data-disabled'),
      };
    });
  }

  group(title) {
    return this.menu()
      .find('[role="group"]')
      .filter((_, g) => clean(g.firstElementChild?.textContent) === title);
  }

  hasNoGroup(title) {
    return this.menu()
      .find('[role="group"]')
      .should(($groups) => {
        const titles = [...$groups].map((g) => clean(g.firstElementChild?.textContent));
        expect(titles).not.to.include(title);
      });
  }

  /** The entry of a playlist (in the A–Z group unless `group` is given). */
  entry(name, group = 'All playlists (A–Z)') {
    return this.entries(group)
      .filter((_, el) => clean(el.querySelectorAll(':scope > span')[1]?.textContent) === name)
      .first();
  }

  status(name) {
    return this.entry(name).derive(($el) => clean($el[0]?.querySelectorAll(':scope > span')[2]?.textContent));
  }

  pick(name) {
    this.entry(name).click();
  }

  newPlaylist() {
    return this.menu().findByRole('menuitem', { name: 'New playlist' });
  }

  filter() {
    return this.menu().findByRole('textbox', { name: 'Filter playlists' });
  }

  message(text) {
    return this.menu().contains(text);
  }

  shouldBeClosed() {
    return cy.findByRole('menu').should('not.exist');
  }
}

// ---- dialogs -----------------------------------------------------------------------------------

export const dialog = (name) => cy.findByRole('dialog', { name });
export const alertDialog = (name) => cy.findByRole('alertdialog', { name });

/** A field's error: the element its `aria-describedby` names (the one whose id ends in -error). */
export function fieldError(input) {
  return input.should('have.attr', 'aria-invalid', 'true').then(($input) => {
    const ids = ($input.attr('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
    const id = ids.find((x) => x.endsWith('-error')) ?? ids[ids.length - 1];
    return cy.get(`[id="${id}"]`);
  });
}

/** `New playlist` / `Edit details` (S5): Name, Description (optional), Cancel, Create / Save. */
export class PlaylistFormDialog {
  constructor(title = 'New playlist') {
    this.title = title;
  }

  dialog() {
    return dialog(this.title);
  }

  name() {
    return this.dialog().findByLabelText('Name');
  }

  description() {
    return this.dialog().findByLabelText('Description (optional)');
  }

  submit() {
    return this.dialog().findByRole('button', { name: this.title === 'Edit details' ? 'Save' : 'Create' });
  }

  cancel() {
    return this.dialog().findByRole('button', { name: 'Cancel' });
  }

  close() {
    return this.dialog().findByRole('button', { name: 'Close' });
  }

  /** The counter under a field, e.g. `14/120`. */
  counter(text) {
    return this.dialog().contains(new RegExp(`^${escapeRe(text)}$`));
  }

  note() {
    return this.dialog().find('form > p').first();
  }

  formError() {
    return this.dialog().findByRole('alert');
  }

  fill({ name, description }) {
    if (name != null) this.name().clear().type(name, { delay: 0 });
    if (description != null) this.description().clear().type(description, { delay: 0 });
    return this;
  }
}

/** `Discard this playlist?` / `Discard your changes?`: Keep editing, Discard. */
export const discardDialog = (title = 'Discard this playlist?') => ({
  dialog: () => alertDialog(title),
  keepEditing: () => alertDialog(title).findByRole('button', { name: 'Keep editing' }).click(),
  discard: () => alertDialog(title).findByRole('button', { name: 'Discard' }).click(),
});

/** `Your favorites are full` (D-07): radiogroup `Favorite to replace`, Cancel, Replace. */
export const replaceDialog = {
  dialog: () => dialog('Your favorites are full'),
  group: () => replaceDialog.dialog().findByRole('radiogroup', { name: 'Favorite to replace' }),
  /** Yields `[{ name, meta }]` per radio, in order. */
  options: () =>
    replaceDialog
      .group()
      .find('label')
      .mapTo((label) => {
        const text = label.querySelector(':scope > span:not([aria-hidden])') ?? label;
        return { name: clean(text.firstElementChild?.textContent), meta: clean(text.lastElementChild?.textContent) };
      }),
  radio: (name) => replaceDialog.group().findByRole('radio', { name: new RegExp(`^${escapeRe(name)}\\b`) }),
  pick: (name) =>
    replaceDialog
      .group()
      .find('label')
      .filter((_, l) => clean(l.querySelector('b')?.textContent) === name)
      .find('input[type="radio"]')
      .check(),
  replace: () => replaceDialog.dialog().findByRole('button', { name: 'Replace' }),
  cancel: () => replaceDialog.dialog().findByRole('button', { name: 'Cancel' }),
};

/** `Log in to favorite playlists` (signed out). */
export const loginPrompt = {
  dialog: () => dialog('Log in to favorite playlists'),
  logIn: () => loginPrompt.dialog().findByRole('link', { name: 'Log in' }),
  signUp: () => loginPrompt.dialog().findByRole('link', { name: 'Sign up' }),
};
