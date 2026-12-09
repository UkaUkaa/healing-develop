/**
 * Where the site runs. The flag is fixed at build time (see astro.config.mjs): a Netlify build produces
 * short-lived functions without a disk of their own, a regular build produces one long-running Node server.
 * Scripts started with tsx have no build step, hence the typeof check.
 */
declare const __NETLIFY__: boolean;

export const ON_NETLIFY: boolean = typeof __NETLIFY__ !== 'undefined' ? __NETLIFY__ : false;

declare const __BUILD__: string;
/** Build number for the admin panel ("1.05.01060912": build 1.05, last commit at 01:06 on 9 December), counted in astro.config.mjs. Empty when unknown. */
export const BUILD: string = typeof __BUILD__ !== 'undefined' ? __BUILD__ : '';
