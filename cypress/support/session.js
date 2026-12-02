/** Where the app keeps its refresh token (D-11). A module of its own, so specs can import it
 * without loading commands.js again (Cypress refuses to register the same query twice). */
export const REFRESH_KEY = 'runlist.refresh_token';
