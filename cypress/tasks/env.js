/**
 * Settings and the dev-only guard (UI-Test-Design.md §3). Node side: the config file and the tasks.
 *
 * Every setting comes from the environment, then `.env` (git-ignored), then the defaults below.
 * The suite refuses to start unless the UI, the API and the production image are all on this
 * machine or on the local Docker network: prod (GCP, free tier, real data) is never reachable.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
dotenv.config({ path: path.join(ROOT, '.env'), quiet: true });

/** Hosts that can only be the local dev stack. host.docker.internal: `act` reaching this machine. */
export const DEV_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
  'music-ui',
  'music-ui-prod',
  'music-api',
  'host.docker.internal',
]);

export class NotDevError extends Error {
  constructor(name, url) {
    super(
      `${name}=${url} is not the local dev stack. This suite only runs against dev ` +
        `(${[...DEV_HOSTS].join(', ')}). Never point it at prod.`,
    );
    this.name = 'NotDevError';
  }
}

const trimSlash = (url) => String(url).replace(/\/+$/, '');

/** Throws NotDevError unless `url` is on a dev host. Returns the URL. */
export function assertDevUrl(name, url) {
  let host;
  try {
    host = new URL(url).hostname;
  } catch {
    throw new NotDevError(name, url);
  }
  if (!DEV_HOSTS.has(host)) throw new NotDevError(name, url);
  return url;
}

const flag = (value, fallback) => (value == null || value === '' ? fallback : /^(1|true|yes|on)$/i.test(value));

/**
 * The run ID ({run}): 6 hex characters, new for every run (every `cypress run` / `cypress open`).
 * Set RUNLIST_RUN to reuse one, e.g. to look at a failed run's data before cleanup.
 */
process.env.RUNLIST_RUN ||= crypto.randomBytes(3).toString('hex');

export const env = {
  UI_URL: trimSlash(process.env.UI_URL || 'http://localhost:5173'),
  API_URL: trimSlash(process.env.API_URL || 'http://localhost:8081/api/v1'),
  PROD_IMAGE_URL: trimSlash(process.env.PROD_IMAGE_URL || 'http://localhost:8082'),
  RUN: process.env.RUNLIST_RUN,
  ADMIN_USERNAME: process.env.APP_ADMIN_USERNAME || '',
  ADMIN_PASSWORD: process.env.APP_ADMIN_PASSWORD || '',
  /** Opt-in groups (UI-Test-Design.md §9): they need more than the default stack. */
  PRODIMAGE: flag(process.env.PRODIMAGE, false),
  SEED: flag(process.env.SEED, false),
  /** xfail (default): the known UI differences of docs/FINDINGS.md don't fail the run. fail: they do. */
  KNOWN_ISSUES: (process.env.KNOWN_ISSUES || 'xfail').toLowerCase() === 'fail' ? 'fail' : 'xfail',
};

/** Throws NotDevError unless UI_URL, API_URL and PROD_IMAGE_URL are all dev. */
export function assertDev() {
  assertDevUrl('UI_URL', env.UI_URL);
  assertDevUrl('API_URL', env.API_URL);
  assertDevUrl('PROD_IMAGE_URL', env.PROD_IMAGE_URL);
}

// Checked when this module loads: cypress.config.js imports it, so nothing starts on a bad URL.
assertDev();
