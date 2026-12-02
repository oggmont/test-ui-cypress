# Writing tests

The design comes first. A new or changed case starts in [UI-Test-Design.md](https://github.com/oggmont/design-system-runlist/blob/main/UI-Test-Design.md) (design-system-runlist), then gets its test here.

## Where a test goes

One spec per flow, in its area's folder: `cypress/e2e/<area>/ut-<area>-<nn>-<flow>.cy.js`. One `describe` per flow, with the area tag, and one `it` per case:

```js
// UT-PL-04 Copy link (UI-Test-Design.md §11.9, F5, BR-14, US-14). Who: anyone.
import { data } from '../../support/data.js';
import { toast } from '../../pages/components.js';
import { playlistPage } from '../../pages/screens.js';

describe('UT-PL-04 Copy link', { tags: '@pl' }, () => {
  it("UT-PL-04-F1 Private can't be shared", { tags: ['@p2', '@role'] }, () => {
    const { users, pl } = data();
    cy.fastLogin(users.owner, `/playlists/${pl.private.id}`);
    playlistPage.copyLink().should('have.attr', 'aria-disabled', 'true');
  });
});
```

## Names and tags

- **Title**: the case ID, a space, the design's case name: `UT-PL-04-F1 Private can't be shared`. Data-driven variants add `[variant]` at the end: `UT-NAV-02-U1 Redirect to Login [/songs]`.
- **Tags**, written literally in the test's options (not in a variable: selection and the coverage check read them without running the spec):
  - exactly one **priority**: `@p1` for an H1, `@p3` for L and P cases, for `mock`, `prodimage`, `collab`, `seed`, `a11y`, and for cases the design marks P3; `@p2` for the rest;
  - the **category** of the ID's letter: H `@happy`, U `@unauth`, I `@invalid`, E `@empty`, N `@notfound`, F `@role`, L `@limit`, P `@stale`, R `@failure`;
  - the special ones the case needs: `@intercept`, `@mock`, `@phone`, `@tablet`, `@prodimage`, `@seed`, `@collab`, `@serial`, `@a11y`;
  - for a known UI difference: `@known-issue` and its `@F-nn` (add the finding to [FINDINGS.md](FINDINGS.md)).
- The **area** tag goes on the `describe`.

`make coverage` checks all of this and fails on a missing case or a wrong tag. CI runs it too.

## The rules (design §4)

1. **One behavior per case**, at most about six UI steps. Build the state through the API (`api.*`), not by clicking through other screens.
2. **Log in fast** with `cy.fastLogin(user, path)`. Only the Login and Sign up cases use the forms. Never `cy.session` or saved storage: refresh tokens are single use.
3. **Each case creates what it changes**: `fresh()` / `fresh2()`. Fixture users and playlists (`data().users`, `data().pl`) are read-only. A form sign-up takes its username from `signupName()`, so it's deleted after the test.
4. **Assert what a person sees**: text, roles, accessible names, `aria-pressed`, `aria-current`, `aria-disabled`, the URL (`cy.atPath`).
5. **Random content by shape**: count rows and cards, check columns and "not by you", never which song appears. Use search for a known song.
6. **No absolute counts on shared data**: count only what belongs to the case's own users.
7. **Wait for conditions, never sleep**: Cypress retries assertions; `cy.atPath` waits for the URL; `until()` waits for API state. A fixed `cy.wait(ms)` only where a time window _is_ the check (toast timing, "no reload within 10 s"), with an `eslint-disable` comment that says so.
8. **Clean up** happens by itself for everything created through `fresh()`, `fresh2()`, `signupName()` and the fixtures. Don't create users any other way.
9. **Never point anything at prod.** The URLs come from the environment, and the guard refuses non-local hosts.

## Page objects and locators

- Add or reuse a locator in [screens.js](../cypress/pages/screens.js) or [components.js](../cypress/pages/components.js); a test never writes a selector.
- In this order: `findByRole(role, { name })`, `findByLabelText`, then `cy.contains(text)` scoped to a located container. Never a CSS class, never a generated id.
- To turn elements into data that an assertion can retry on, use the `mapTo` / `derive` queries, not `.then()`:

  ```js
  titles() {
    return this.rows().mapTo((row) => songOf(row).title);   // retried by .should(...)
  }
  ```

- Before taking the first item of a list, wait for it: `cards().should('not.be.empty').then(([first]) => …)`.

## Network failures and mocks

```js
import { block, mockJson, EMPTY_PAGE } from '../../support/network.js';

const songs = block({ method: 'GET', pathname: '/api/v1/tracks/random' }); // status 0 in the app
// … the error state …
songs.unblock(); // and recover

mockJson({ method: 'GET', pathname: '/api/v1/playlists/random' }, EMPTY_PAGE(12));
```

Block a write only after the page has loaded, or give `method`, so the page's own reads still work.

## Viewports

```js
import { PHONE } from '../../support/viewports.js';
it('UT-RESP-01-H1 Tab bar', { tags: ['@p1', '@happy', '@phone'], ...PHONE }, () => { … });
```

## Before you're done

```bash
make one CASE=UT-PL-04            # the flow you touched, headless
make one CASE=UT-PL-04 HEADED=--headed
make lint coverage                # ESLint, Prettier, design coverage and tag rules
make leftovers                    # 0: nothing left in the dev database
```
