/**
 * Accessibility smoke (UT-A11Y-01): axe-core 4 injected into the app's window and run on the
 * whole document, so an open dialog is checked with the page behind it.
 * (cypress-axe doesn't support Cypress 16 yet; this is the part of it the suite needs.)
 */
import * as allure from 'allure-js-commons';

const BLOCKING = ['serious', 'critical'];

/** Yields the serious and critical violations on the page now (also attached to the report). */
export function seriousViolations(label) {
  return cy
    .task('axe:source', null, { log: false })
    .then((source) =>
      cy.window({ log: false }).then((win) => {
        if (!win.axe) win.eval(source);
        return win.axe.run(win.document, { resultTypes: ['violations'] });
      }),
    )
    .then((result) => {
      const violations = result.violations
        .filter((v) => BLOCKING.includes(v.impact))
        .map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.slice(0, 5).map((n) => n.target.join(' ')),
        }));
      if (violations.length) {
        allure.attachment(`axe ${label}`, JSON.stringify(violations, null, 2), 'application/json');
        Cypress.log({ name: 'axe', message: `${label}: ${violations.map((v) => v.id).join(', ')}` });
      }
      return violations;
    });
}

export const describeViolations = (violations) =>
  violations.map((v) => `${v.impact} ${v.id}: ${v.help} → ${v.nodes.join(', ')}`).join('\n');

/** Asserts no serious or critical violations. */
export function expectNoSeriousViolations(label) {
  seriousViolations(label).then((violations) => {
    expect(violations, `serious/critical axe violations on ${label}\n${describeViolations(violations)}`).to.have.length(
      0,
    );
  });
}
