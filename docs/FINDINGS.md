# Findings

Where the UI build on `main` (the build in prod, `62521a9`) differs from [UI-Test-Design.md](https://github.com/oggmont/design-system-runlist/blob/main/UI-Test-Design.md). The tests keep asserting the design, and each affected test carries the tags `@known-issue` and `@F-nn`. Cypress reports it as failed; the quality gate ([scripts/results-summary.js](../scripts/results-summary.js)) counts the failure as expected and fails the run the day the test passes, so the tags get removed together with the fix. `KNOWN_ISSUES=fail` (or the workflow's `fail_on_known_issues`) makes them fail the gate like any test.

F-01 to F-06 were also found by the TestCafe suite (`test-ui-testcafe/docs/FINDINGS.md`), with the same IDs. F-07 is new in this suite.

| ID                                                                          | Case                                               | Area                                    | Shows     |
| --------------------------------------------------------------------------- | -------------------------------------------------- | --------------------------------------- | --------- |
| [F-01](#f-01-login-doesnt-focus-the-first-empty-field)                      | UT-AUTH-01-E1                                      | Login                                   | always    |
| [F-02](#f-02-log-in-to-favorite-stays-open-on-the-login-page)               | UT-PL-03-U2                                        | Playlist page, signed out               | always    |
| [F-03](#f-03-a-rename-under-an-open-edit-dialog-isnt-detected)              | UT-EDIT-01-P1                                      | Edit details (design vs. API)           | always    |
| [F-04](#f-04-the-account-menu-buttons-name-doesnt-contain-its-visible-text) | UT-A11Y-01-H1 (every signed-in screen)             | Header, accessibility                   | always    |
| [F-05](#f-05-some-avatar-colors-fail-contrast)                              | UT-A11Y-01-H1 (screens and dialogs with an avatar) | Avatars, accessibility                  | some runs |
| [F-06](#f-06-closing-a-dialog-doesnt-return-focus-to-what-opened-it)        | UT-A11Y-01-H3                                      | Dialogs, accessibility                  | always    |
| [F-07](#f-07-a-chunk-that-is-really-missing-reloads-the-page-forever)       | UT-NAV-05-N1                                       | New build under an open tab (prodimage) | always    |

## F-01 Login doesn't focus the first empty field

**Design** (UT-AUTH-01-E1): submitting Login with both fields empty shows `Enter your username or email.` and `Enter your password.`, and **focus is on `Username or email`**.

**Build:** the messages appear; focus stays on `Log in`.

**Why:** `src/pages/LoginPage.jsx`, `handleSubmit`, looks for `[aria-invalid="true"]` in the same tick as `setFieldErrors(errors)`, before React re-renders, so nothing is found. Sign up defers it with `requestAnimationFrame` and passes UT-SIGN-01-E1.

**Proposed fix** (ui-react-runlist): as in `SignupPage`:

```js
const form = event.currentTarget;
setFieldErrors(errors);
if (Object.keys(errors).length) {
  requestAnimationFrame(() => form.querySelector('[aria-invalid="true"]')?.focus());
  return;
}
```

**Reproduce:** `make one CASE=UT-AUTH-01-E1 HEADED=--headed`.

## F-02 "Log in to favorite" stays open on the Login page

**Design** (UT-PL-03-U2): signed out on a public playlist, `Favorite` → _Log in to favorite playlists_ → `Log in` goes to Login; after logging in, the person is back on the playlist.

**Build:** `Log in` navigates to `/login`, but the dialog stays open over the form (its overlay covers it). Cypress reports it as the dialog still being in the DOM on `/login`.

**Why:** the dialog's state lives in `FavoritesProvider`, which wraps every route (`RootLayout`), so it survives the navigation. `LoginPromptDialog`'s links navigate without closing it.

**Proposed fix:** close it when either link is used (`onOpenChange(false)` in the links' `onClick`), or when `location.pathname` changes.

**Reproduce:** `make one CASE=UT-PL-03-U2 HEADED=--headed`.

## F-03 A rename under an open Edit dialog isn't detected

**Design** (UT-EDIT-01-P1): while `Edit details` is open, the playlist is renamed through the API; `Save` shows `This playlist changed while you were editing. Check the details and save again.` and reloads the name.

**Build:** `Save` succeeds and overwrites the other rename (the dialog closes with `Saved`).

**Why: the two designs disagree.** The UI sends `PATCH` with `If-Match` and handles `412` as designed, but [API-Design.md § Versions](https://github.com/oggmont/design-system-runlist/blob/main/API-Design.md) bumps `playlist.version` only on track-list changes, so a rename doesn't make the dialog stale. The §5.3 helper `rename` can't produce the case.

**Proposed fix** (a decision for design-system-runlist): either the API bumps `version` on detail changes too, or the case arranges the stale state with `touch(P)` and drops "Name now `Renamed {run}`".

**Reproduce:** `make one CASE=UT-EDIT-01-P1`.

## F-04 The Account menu button's name doesn't contain its visible text

**Design** (UT-A11Y-01-H1, WCAG 2.2 AA): no serious or critical axe violations.

**Build:** on every signed-in screen axe reports `label-content-name-mismatch` (serious, WCAG 2.5.3 _Label in Name_): the header button shows the initials ("SL") but is named "Account menu".

**Proposed fix** (`src/app/layout/Header.jsx`): a name containing the visible text, e.g. ``aria-label={`Account menu, ${initials}`}``. Keep "Account menu" at the start so §7's locator still matches (`/^Account menu/`), and update §7 in the same change.

**Reproduce:** `make one CASE=UT-A11Y-01-H1` (the signed-in variants; the axe results are attached to the Allure report).

## F-05 Some avatar colors fail contrast

**Build:** axe reports `color-contrast` (serious) for avatars on some runs only: the background comes from `avatarColor(username)` (`src/lib/cover.js`), and white initials on some of those colors are below 4.5:1. Usernames are new on every run, so whether it shows depends on the run. It can show on any screen with an avatar, including a signed-out playlist page (the owner's avatar) and behind dialogs.

**Proposed fix:** pick avatar colors from a palette checked for 4.5:1 against white (or pick the text color per background), with a unit test over the palette.

**In the gate:** F-05 is **intermittent**: its tests failing is expected, and their passing doesn't count as "fixed".

## F-06 Closing a dialog doesn't return focus to what opened it

**Design** (UT-A11Y-01-H3, Design-System.md § Dialog): open `New playlist`, Tab 10 times (focus stays inside), Esc → **focus is back on `New playlist`**.

**Build:** the focus trap works; after Esc, focus is on `<body>`.

**Why:** the dialogs (`src/components/Modal.jsx`) are opened from state, without a Radix `Dialog.Trigger`, and Radix returns focus to the trigger on close, so nothing gets it.

**Proposed fix:** remember `document.activeElement` on open and focus it in `onCloseAutoFocus` (`event.preventDefault(); opener?.focus()`), or render the openers as `Dialog.Trigger`.

**Reproduce:** `make one CASE=UT-A11Y-01-H3 HEADED=--headed`.

## F-07 A chunk that is really missing reloads the page forever

**Design** (UT-NAV-05-N1, `prodimage`): when every request for a page's code chunk fails (`/assets/SongsPage-*.js` answers `404`), the app reloads **once**, then shows `Something went wrong` · `Reload the page, or start from Home.` · `Go to Home`, and doesn't reload again.

**Build:** the page reloads in a loop. Cypress stops it after 20 reloads: `The application redirected to http://localhost:8082/songs more than 20 times`. A person would see the page flash forever. UT-NAV-05-H1 (the chunk missing once) passes: one reload, then the page loads.

**Why:** the "reload once" flag is cleared by the failure it should guard. In `src/main.jsx` the app listens to Vite's `vite:preloadError`; `reloadForNewBuild()` sets the flag `runlist.reloadedForNewBuild`, starts the reload and calls `event.preventDefault()`. Vite's preload helper (`return baseModule().catch(handlePreloadError)`, in the built `index-*.js`) then **resolves** the failed `import()` with `undefined` instead of rejecting, so `importFresh` (`src/app/staleBuild.js`) takes its success path and runs `storage()?.removeItem(FLAG)` before the reload lands. The next page load finds no flag and reloads again.

**Proposed fix** (ui-react-runlist): treat a resolved-but-empty module as a failure, and only clear the flag after a real module loaded:

```js
export async function importFresh(load, reload = defaultReload) {
  try {
    const module = await load();
    if (!module) throw new Error('Chunk failed to load'); // vite:preloadError was prevented
    storage()?.removeItem(FLAG);
    return module;
  } catch (error) {
    if (reloadForNewBuild(reload)) return new Promise(() => {});
    throw error;
  }
}
```

A unit test in `staleBuild.test.js`: a `load` that resolves to `undefined` with the flag already set must throw, not reload, and must keep the flag.

**Reproduce:** `make stack-up-prod`, then `PRODIMAGE=true make one CASE=UT-NAV-05 HEADED=--headed`.
