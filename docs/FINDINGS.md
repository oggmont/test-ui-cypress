# Findings

Where the UI build differs from [UI-Test-Design.md](https://github.com/oggmont/design-system-runlist/blob/main/UI-Test-Design.md). The tests keep asserting the design, and each affected test carries the tags `@known-issue` and `@F-nn`. Cypress reports it as failed; the quality gate ([scripts/results-summary.js](../scripts/results-summary.js)) counts the failure as expected and fails the run the day the test passes, so the tags get removed together with the fix. `KNOWN_ISSUES=fail` (or the workflow's `fail_on_known_issues`) makes them fail the gate like any test.

**Fixed:** F-01, F-02 and F-04 to F-07 were found by the UI suites and fixed in the UI: focus after an empty Login, the _Log in to favorite_ dialog left open over Login, the account button's accessible name, avatar contrast, focus after closing a dialog, and a reload loop after a deploy. Their markers and sections are gone; the IDs aren't reused. **Open:** F-03 only.

| ID                                                             | Case          | Area                          | Shows  |
| -------------------------------------------------------------- | ------------- | ----------------------------- | ------ |
| [F-03](#f-03-a-rename-under-an-open-edit-dialog-isnt-detected) | UT-EDIT-01-P1 | Edit details (design vs. API) | always |

## F-03 A rename under an open Edit dialog isn't detected

**Design** (UT-EDIT-01-P1): while `Edit details` is open, the playlist is renamed through the API; `Save` shows `This playlist changed while you were editing. Check the details and save again.` and reloads the name.

**Build:** `Save` succeeds and overwrites the other rename (the dialog closes with `Saved`).

**Why: the two designs disagree.** The UI sends `PATCH` with `If-Match` and handles `412` as designed, but [API-Design.md § Versions](https://github.com/oggmont/design-system-runlist/blob/main/API-Design.md) bumps `playlist.version` only on track-list changes, so a rename doesn't make the dialog stale. The §5.3 helper `rename` can't produce the case.

**Proposed fix** (a decision for design-system-runlist): either the API bumps `version` on detail changes too, or the case arranges the stale state with `touch(P)` and drops "Name now `Renamed {run}`".

**Reproduce:** `make one CASE=UT-EDIT-01-P1`.
