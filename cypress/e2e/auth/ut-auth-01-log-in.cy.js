// UT-AUTH-01 Log in (UI-Test-Design.md §11.1). Who: anon · Start: /login · Data: fresh.
import { data, fresh } from '../../support/data.js';
import { block } from '../../support/network.js';
import { loginPage, signupPage, songsPage, homePage } from '../../pages/screens.js';
import { header } from '../../pages/components.js';

const WRONG = "That username and password don't match. Check them and try again.";

describe('UT-AUTH-01 Log in', { tags: '@auth' }, () => {
  it('UT-AUTH-01-H1 Log in with the username', { tags: ['@p1', '@happy'] }, () => {
    fresh().then((me) => {
      loginPage.visit();
      loginPage.logIn(me.username, me.password);
      cy.atPath('/');
      homePage.expectGreeting('Sofía');
      header.accountMenu().should('be.visible');
    });
  });

  it('UT-AUTH-01-H2 Log in with the email', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      loginPage.visit();
      loginPage.logIn(`${me.username}@example.com`, me.password);
      cy.atPath('/');
      header.accountMenu().should('be.visible');
    });
  });

  it('UT-AUTH-01-H3 Enter submits', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      loginPage.visit();
      loginPage.username().type(me.username);
      loginPage.password().type(`${me.password}{enter}`, { log: false });
      cy.atPath('/');
    });
  });

  it('UT-AUTH-01-H4 Back to where you were going', { tags: ['@p2', '@happy'] }, () => {
    fresh().then((me) => {
      cy.visit('/songs?q=come+together');
      cy.atPath('/login');
      loginPage.logIn(me.username, me.password);
      cy.atPath('/songs?q=come+together');
      songsPage.search().should('have.value', 'come together');
    });
  });

  it('UT-AUTH-01-H5 Show and hide the password', { tags: ['@p2', '@happy'] }, () => {
    loginPage.visit();
    loginPage.password().type(data().pw, { log: false });
    loginPage.showPassword().click();
    loginPage.password().should('have.attr', 'type', 'text');
    loginPage.hidePassword().click();
    loginPage.password().should('have.attr', 'type', 'password');
  });

  it('UT-AUTH-01-H6 Link to sign up', { tags: ['@p2', '@happy'] }, () => {
    loginPage.visit();
    loginPage.signUpLink().click();
    cy.atPath('/signup');
    signupPage.heading().should('be.visible');
  });

  it('UT-AUTH-01-I1 Wrong password', { tags: ['@p2', '@invalid'] }, () => {
    fresh().then((me) => {
      loginPage.visit();
      loginPage.logIn(me.username, `wrong-${data().run}`);
      loginPage.banner().should('have.text', WRONG);
      cy.atPath('/login');
      loginPage.submit().should('have.text', 'Log in');
      loginPage.username().should('be.enabled');
      loginPage.password().should('be.enabled');
    });
  });

  it('UT-AUTH-01-I2 Unknown user', { tags: ['@p2', '@invalid'] }, () => {
    loginPage.visit();
    loginPage.logIn(data().missing, data().pw);
    loginPage.banner().should('have.text', WRONG);
    cy.atPath('/login');
  });

  it("UT-AUTH-01-I3 Username field doesn't auto-capitalize", { tags: ['@p3', '@invalid'] }, () => {
    loginPage.visit();
    loginPage
      .username()
      .should('have.attr', 'autocapitalize', 'none')
      .and('have.attr', 'autocorrect', 'off')
      .and('have.attr', 'spellcheck', 'false');
  });

  it('UT-AUTH-01-E1 Both empty', { tags: ['@p2', '@empty', '@known-issue', '@F-01'] }, () => {
    loginPage.visit();
    loginPage.submit().click();
    loginPage.error(loginPage.username()).should('have.text', 'Enter your username or email.');
    loginPage.error(loginPage.password()).should('have.text', 'Enter your password.');
    loginPage.form().findByRole('alert').should('not.exist');
    loginPage.username().should('have.focus');
  });

  it('UT-AUTH-01-E2 Username only spaces', { tags: ['@p2', '@empty'] }, () => {
    loginPage.visit();
    loginPage.logIn('   ', data().pw);
    loginPage.error(loginPage.username()).should('have.text', 'Enter your username or email.');
    cy.atPath('/login');
  });

  it('UT-AUTH-01-E3 Password empty', { tags: ['@p2', '@empty'] }, () => {
    loginPage.visit();
    loginPage.logIn('someone', null);
    loginPage.error(loginPage.password()).should('have.text', 'Enter your password.');
    loginPage.username().should('not.have.attr', 'aria-invalid');
  });

  it('UT-AUTH-01-U1 Already signed in', { tags: ['@p2', '@unauth'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/login');
      cy.atPath('/');
    });
  });

  it('UT-AUTH-01-R1 API unreachable', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    fresh().then((me) => {
      loginPage.visit();
      const login = block({ method: 'POST', pathname: '/api/v1/auth/login' });
      loginPage.logIn(me.username, me.password);
      loginPage.banner().should('contain.text', "Can't reach Runlist right now.");
      loginPage.tryAgain().should('be.visible');
      login.unblock();
      loginPage.tryAgain().click();
      cy.atPath('/');
    });
  });

  it('UT-AUTH-01-L1 Rate limit', { tags: ['@p3', '@limit', '@prodimage', '@serial'] }, () => {
    const prod = Cypress.expose('PROD_IMAGE_URL');
    cy.visit(`${prod}/login`);
    const wrong = `wrong-${data().run}`;
    // 21 quick wrong submits from this IP: nginx answers 429 at the 11th–21st (10 a minute, burst 10).
    const submit = (n) => {
      if (n > 21) return;
      loginPage.username().clear().type(data().missing, { delay: 0 });
      loginPage.password().clear().type(wrong, { delay: 0, log: false });
      loginPage.submit().click();
      loginPage.submit().should('have.text', 'Log in');
      loginPage.banner().then(($b) => {
        if (!$b.text().includes(WRONG)) return;
        submit(n + 1);
      });
    };
    submit(1);
    // Today's text (Q-UT-01): the nginx 429 isn't the wrong-password message.
    loginPage.banner().should('not.contain.text', WRONG).and('contain.text', 'Request failed with status 429');
    // Serial (design: "Wait 60 s before other prodimage cases"): nginx refills 10 requests a
    // minute, and the next cases log in and refresh on :8082. A probe would spend the refill.
    // eslint-disable-next-line cypress/no-unnecessary-waiting -- the limiter's window is the condition
    cy.wait(61_000);
  });
});
