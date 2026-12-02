/**
 * One page object per screen (UI-Design.md S1–S8 and the not-found page). Getters return
 * Cypress chains to assert on; actions do what a person does. See components.js for the rules
 * on locators.
 */
import { CardList, SongTable, PlaylistFormDialog, fieldError, section, textOf } from './components.js';

// ---- S1 Login ----------------------------------------------------------------------------------

export const loginPage = {
  visit: () => cy.visit('/login'),
  heading: () => cy.findByRole('heading', { level: 1, name: 'Log in' }),
  form: () => cy.findByRole('form', { name: 'Log in' }),
  username: () => cy.findByLabelText('Username or email'),
  password: () => cy.findByLabelText('Password'),
  submit: () => loginPage.form().findByRole('button', { name: /^(Log in|Logging in…)$/ }),
  showPassword: () => cy.findByRole('button', { name: 'Show password' }),
  hidePassword: () => cy.findByRole('button', { name: 'Hide password' }),
  banner: () => loginPage.form().findByRole('alert'),
  tryAgain: () => loginPage.banner().findByRole('button', { name: 'Try again' }),
  signUpLink: () => cy.findByRole('link', { name: 'Create an account →' }),
  error: (input) => fieldError(input),
  logIn(username, password) {
    if (username) loginPage.username().type(username, { delay: 0 });
    if (password) loginPage.password().type(password, { delay: 0, log: false });
    loginPage.submit().click();
  },
};

// ---- S2 Sign up --------------------------------------------------------------------------------

export const signupPage = {
  visit: () => cy.visit('/signup'),
  heading: () => cy.findByRole('heading', { level: 1, name: 'Create your account' }),
  form: () => cy.findByRole('form', { name: 'Create your account' }),
  name: () => cy.findByLabelText('Name'),
  username: () => cy.findByLabelText('Username'),
  email: () => cy.findByLabelText('Email'),
  password: () => cy.findByLabelText('Password'),
  country: () => cy.findByLabelText('Country (optional)'),
  submit: () => cy.findByRole('button', { name: /^(Create account|Creating account…)$/ }),
  banner: () => signupPage.form().findByRole('alert'),
  logInLink: () => cy.findByRole('link', { name: 'Log in →' }),
  error: (input) => fieldError(input),
  fill({ name, username, email, password, country }) {
    if (name != null) signupPage.name().clear().type(name, { delay: 0 });
    if (username != null) signupPage.username().clear().type(username, { delay: 0 });
    if (email != null) signupPage.email().clear().type(email, { delay: 0 });
    if (password != null) signupPage.password().clear().type(password, { delay: 0, log: false });
    if (country) signupPage.country().select(country);
  },
};

// ---- S3 Home -----------------------------------------------------------------------------------

const sectionCount = (title) => section(title).find('h2').next();

export const homePage = {
  visit: () => cy.visit('/'),
  greeting: () => cy.findByRole('heading', { level: 1 }),
  /** "Good morning, Sofía" / afternoon / evening, by the browser's hour (before 12, before 18, after). */
  expectGreeting(firstName) {
    cy.window().then((win) => {
      const hour = new win.Date().getHours();
      const part = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
      // Within a minute of a boundary the page may have used the previous part of the day.
      homePage
        .greeting()
        .should(($h) =>
          expect(textOf($h)).to.match(new RegExp(`^Good (${part}|morning|afternoon|evening), ${firstName}$`)),
        );
      homePage.greeting().should(($h) => expect(textOf($h)).to.match(/^Good (morning|afternoon|evening), /));
    });
  },
  sectionHeadings: () => cy.findAllByRole('heading', { level: 2 }),
  section,
  count: (title) => sectionCount(title),
  favorites: new CardList('Your favorites', () => section('Your favorites')),
  discover: new CardList('Playlists to discover', () => section('Playlists to discover')),
  mine: new CardList('Your other playlists', () => section('Your other playlists')),
  songsForYou: new SongTable('Songs for you'),
  shuffleSongs: () => section('Songs for you').findByRole('button', { name: 'Shuffle' }),
  seeAll: (title) => section(title).findByRole('link', { name: 'See all →' }),
  error: (title) => section(title).findByRole('alert'),
};

// ---- S4 Songs ----------------------------------------------------------------------------------

export const songsPage = {
  visit: (q) => cy.visit(q ? `/songs?q=${encodeURIComponent(q).replace(/%20/g, '+')}` : '/songs'),
  heading: () => cy.findByRole('heading', { level: 1, name: 'Songs' }),
  search: () => cy.findByRole('search').findByRole('searchbox', { name: 'Search songs' }),
  clear: () => cy.findByRole('button', { name: 'Clear search' }),
  shuffle: () => cy.findByRole('search').findByRole('button', { name: 'Shuffle' }),
  status: () => cy.findByRole('status'),
  random: new SongTable('Random songs'),
  results: new SongTable('Search results'),
  loadMore: () => cy.findByRole('button', { name: 'Load 20 more' }),
  loadMoreResults: () => cy.findByRole('button', { name: 'Load more results' }),
  error: () => cy.findByRole('main').findByRole('alert'),
  type(text) {
    songsPage.search().type(text, { delay: 0 });
  },
};

// ---- S6 Discover -------------------------------------------------------------------------------

export const discoverPage = {
  visit: () => cy.visit('/discover'),
  heading: () => cy.findByRole('heading', { level: 1, name: 'Discover playlists' }),
  intro: () => cy.findByRole('main').contains('Public playlists from other people.'),
  grid: new CardList('Playlists'),
  shuffle: () => cy.findByRole('main').findByRole('button', { name: 'Shuffle' }),
  loadMore: () => cy.findByRole('button', { name: 'Load more' }),
  error: () => cy.findByRole('main').findByRole('alert'),
};

// ---- S7 Playlist -------------------------------------------------------------------------------

export const playlistPage = {
  visit: (id) => cy.visit(`/playlists/${id}`),
  heading: () => cy.findByRole('heading', { level: 1 }),
  /** The visibility badge: the line above the playlist's name. */
  badge: () => playlistPage.heading().prev(),
  owner: (name) => cy.findByRole('main').findByRole('link', { name }),
  /** "3 songs · 12 min · 0 favorites". */
  meta: () =>
    cy
      .findByRole('main')
      .find('div')
      .filter((_, el) => /^\d+ songs? · .+ · \d+ favorites?$/.test(textOf(Cypress.$(el))))
      .last(),
  favorite: () => cy.findByRole('main').findByRole('button', { name: /^(Favorite|Favorited)$/ }),
  copyLink: () => cy.findByRole('button', { name: 'Copy link' }),
  editDetails: () => cy.findByRole('main').findByRole('button', { name: 'Edit details' }),
  more: (name) => cy.findByRole('button', { name: `More for ${name}` }),
  menuItem: (name) => cy.findByRole('menu').findByRole('menuitem', { name }),
  privateHint: () =>
    cy.findByRole('main').contains("Private playlists can't be shared. Favorite it to make it public."),
  songs: (name) => new SongTable(`Songs in ${name}`),
  /** The owner's "3 / 20 songs" footer. */
  capacity: () => cy.findByRole('main').contains(/^\d+ \/ 20 songs$/),
  noCapacity: () =>
    cy
      .findByRole('main')
      .contains(/^\d+ \/ 20 songs$/)
      .should('not.exist'),
  empty: (title = 'No songs yet') => cy.findByRole('main').contains(title),
  error: () => cy.findByRole('main').findByRole('alert'),
  editDialog: new PlaylistFormDialog('Edit details'),
};

/** S7's not-found state (N1, N2): the same for a missing, deleted or someone else's private playlist. */
export const playlistNotFound = {
  title: () => cy.findByRole('main').contains("We can't find this playlist"),
  text: () => cy.findByRole('main').contains('It may have been deleted or made private.'),
  goHome: () => cy.findByRole('main').findByRole('link', { name: 'Go to Home' }),
  expect() {
    playlistNotFound.title().should('be.visible');
    playlistNotFound.text().should('be.visible');
  },
};

// ---- S8 Profile --------------------------------------------------------------------------------

export const profilePage = {
  visit: (username) => cy.visit(`/u/${username}`),
  heading: () => cy.findByRole('heading', { level: 1 }),
  /** "@username · Country": the line under the name. */
  handle: () => profilePage.heading().next(),
  avatarInitials: () =>
    cy
      .findByRole('main')
      .find('[aria-hidden="true"]')
      .filter((_, el) => /^[A-Z]{1,2}$/.test(textOf(Cypress.$(el))))
      .first(),
  editProfile: () => cy.findByRole('button', { name: 'Edit profile' }),
  logOut: () => cy.findByRole('main').findByRole('button', { name: 'Log out' }),
  favorites: new CardList('Favorite playlists', () => section('Favorite playlists')),
  count: () => sectionCount('Favorite playlists'),
  section: () => section('Favorite playlists'),
  error: () => cy.findByRole('main').findByRole('alert'),
};

// ---- Not found ---------------------------------------------------------------------------------

export const notFoundPage = {
  title: () => cy.contains("This page doesn't exist"),
  text: () => cy.contains('Check the address, or start from Home.'),
  goHome: () => cy.findByRole('link', { name: 'Go to Home' }),
  expect() {
    notFoundPage.title().should('be.visible');
    notFoundPage.text().should('be.visible');
    notFoundPage.goHome().should('be.visible');
  },
};
