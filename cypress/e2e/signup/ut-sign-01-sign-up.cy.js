// UT-SIGN-01 Sign up (UI-Test-Design.md §11.2). Who: anon · Start: /signup
// Every account a case creates through the form is deleted after the case (signupName()).
import { data, fresh, signupName } from '../../support/data.js';
import { block } from '../../support/network.js';
import { signupPage, loginPage, homePage, profilePage } from '../../pages/screens.js';
import { textOf } from '../../pages/components.js';

const valid = (username) => ({
  name: 'Sofía López',
  username,
  email: `${username}@example.com`,
  password: data().pw,
});

describe('UT-SIGN-01 Sign up', { tags: '@sign' }, () => {
  it('UT-SIGN-01-H1 Sign up with every field', { tags: ['@p1', '@happy'] }, () => {
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.fill({ ...valid(username), country: 'Mexico' });
      signupPage.submit().click();
      cy.atPath('/');
      homePage.expectGreeting('Sofía');
      profilePage.visit(username);
      profilePage.handle().should(($h) => expect(textOf($h)).to.eq(`@${username} · Mexico`));
    });
  });

  it('UT-SIGN-01-H2 Country is optional', { tags: ['@p2', '@happy'] }, () => {
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.fill(valid(username));
      signupPage.submit().click();
      cy.atPath('/');
    });
  });

  it('UT-SIGN-01-H3 Username suggested from the name', { tags: ['@p2', '@happy'] }, () => {
    signupPage.visit();
    signupPage.name().type('Sofía López');
    signupPage.username().should('have.value', 'sofia.lopez');
  });

  it('UT-SIGN-01-H4 An edited username stays', { tags: ['@p2', '@happy'] }, () => {
    signupPage.visit();
    signupPage.name().type('Sofía López');
    signupPage.username().clear().type('my.own.name');
    signupPage.name().clear().type('Ana García');
    signupPage.username().should('have.value', 'my.own.name');
  });

  it('UT-SIGN-01-H5 Countries load', { tags: ['@p2', '@happy'] }, () => {
    signupPage.visit();
    signupPage.country().find('option').should('have.length.greaterThan', 101);
    signupPage.country().find('option').first().should('have.text', 'Choose a country');
    signupPage
      .country()
      .find('option')
      .should(($o) => expect([...$o].map((o) => o.textContent)).to.include('Mexico'));
  });

  it('UT-SIGN-01-H6 Link to log in', { tags: ['@p2', '@happy'] }, () => {
    signupPage.visit();
    signupPage.logInLink().click();
    cy.atPath('/login');
    loginPage.heading().should('be.visible');
  });

  it('UT-SIGN-01-I1 Username format, on blur', { tags: ['@p2', '@invalid'] }, () => {
    signupPage.visit();
    signupPage.username().type('Ab').blur();
    signupPage.error(signupPage.username()).should('have.text', 'Use 3–30 characters: a–z, 0–9, dots and underscores.');
  });

  it("UT-SIGN-01-I2 Username can't exceed 30", { tags: ['@p2', '@invalid'] }, () => {
    signupPage.visit();
    signupPage.username().type('a'.repeat(35));
    signupPage.username().invoke('val').should('have.length', 30);
  });

  it('UT-SIGN-01-I3 Email format, on blur', { tags: ['@p2', '@invalid'] }, () => {
    signupPage.visit();
    signupPage.email().type('sofia@').blur();
    signupPage.error(signupPage.email()).should('have.text', 'Enter an email address like name@example.com.');
  });

  it('UT-SIGN-01-I4 Short password, on blur', { tags: ['@p2', '@invalid'] }, () => {
    signupPage.visit();
    signupPage.password().type('short').blur();
    signupPage.error(signupPage.password()).should('have.text', 'Use at least 8 characters.');
  });

  it('UT-SIGN-01-I5 Long password, on blur', { tags: ['@p2', '@invalid'] }, () => {
    signupPage.visit();
    signupPage.password().type('x'.repeat(73), { delay: 0 }).blur();
    signupPage.error(signupPage.password()).should('have.text', 'Use at most 72 characters.');
  });

  it('UT-SIGN-01-I6 Username taken', { tags: ['@p2', '@invalid'] }, () => {
    const { owner } = data().users;
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.fill({ ...valid(username), username: owner.username });
      signupPage.submit().click();
      signupPage.error(signupPage.username()).should('have.text', `That username is taken. Try ${owner.username}2.`);
      cy.atPath('/signup');
    });
  });

  it('UT-SIGN-01-I7 Email taken', { tags: ['@p2', '@invalid'] }, () => {
    const { owner } = data().users;
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.fill({ ...valid(username), email: owner.email });
      signupPage.submit().click();
      signupPage
        .error(signupPage.email())
        .should(($e) => expect(textOf($e)).to.eq('An account with this email exists. Log in instead?'));
      signupPage
        .error(signupPage.email())
        .findByRole('link', { name: 'Log in instead?' })
        .should('have.attr', 'href', '/login');
    });
  });

  it('UT-SIGN-01-I8 Markup in the name', { tags: ['@p2', '@invalid'] }, () => {
    const name = `<b>Bold</b> ${data().run}`;
    cy.on('window:alert', () => {
      throw new Error('An alert ran: markup was executed');
    });
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.fill({ ...valid(username), name, username });
      signupPage.submit().click();
      cy.atPath('/');
      homePage.greeting().should(($h) => expect(textOf($h)).to.match(/, <b>Bold<\/b>$/));
      homePage.greeting().find('b').should('not.exist');
    });
  });

  it('UT-SIGN-01-E1 Submit an empty form', { tags: ['@p2', '@empty'] }, () => {
    signupPage.visit();
    signupPage.submit().click();
    signupPage.error(signupPage.name()).should('have.text', 'Enter your name.');
    signupPage.username().should('have.attr', 'aria-invalid', 'true');
    signupPage.email().should('have.attr', 'aria-invalid', 'true');
    signupPage.password().should('have.attr', 'aria-invalid', 'true');
    signupPage.name().should('have.focus');
  });

  it('UT-SIGN-01-E2 Name only spaces', { tags: ['@p2', '@empty'] }, () => {
    signupPage.visit();
    signupPage.name().type('   ').blur();
    signupPage.error(signupPage.name()).should('have.text', 'Enter your name.');
  });

  it('UT-SIGN-01-U1 Already signed in', { tags: ['@p2', '@unauth'] }, () => {
    fresh().then((me) => {
      cy.fastLogin(me, '/signup');
      cy.atPath('/');
    });
  });

  it('UT-SIGN-01-R1 API unreachable on submit', { tags: ['@p2', '@failure', '@intercept'] }, () => {
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.country().find('option').should('have.length.greaterThan', 1);
      block({ method: 'POST', pathname: '/api/v1/users' });
      signupPage.fill(valid(username));
      signupPage.submit().click();
      signupPage.banner().should('have.text', "Can't reach the server. Check your connection.");
      signupPage.name().should('have.value', 'Sofía López');
      signupPage.username().should('have.value', username);
      signupPage.email().should('have.value', `${username}@example.com`);
    });
  });

  it("UT-SIGN-01-R2 Countries don't load", { tags: ['@p3', '@failure', '@intercept'] }, () => {
    block({ pathname: '/api/v1/reference/countries' });
    signupName('s').then((username) => {
      signupPage.visit();
      signupPage.name().should('be.visible');
      signupPage.country().find('option').should('have.length', 1).and('have.text', 'Choose a country');
      signupPage.fill(valid(username));
      signupPage.submit().click();
      cy.atPath('/');
    });
  });
});
