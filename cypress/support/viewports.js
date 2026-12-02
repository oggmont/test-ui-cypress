/**
 * The three layouts of UI-Test-Design.md §3, as Cypress test configuration. Spread one into a
 * test's or a describe's options together with its tag:
 *
 *   it('UT-RESP-01-H1 …', { tags: ['@p1', '@happy', '@phone'], ...PHONE }, () => { … })
 *
 * The default (no viewport named) is desktop, 1280 × 800 (cypress.config.js).
 */
export const DESKTOP = { viewportWidth: 1280, viewportHeight: 800 };
export const TABLET = { viewportWidth: 700, viewportHeight: 1000 };
export const PHONE = { viewportWidth: 390, viewportHeight: 844 };
