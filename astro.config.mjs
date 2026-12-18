// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import netlify from '@astrojs/netlify';
import { loadEnv } from 'vite';
import { execFileSync } from 'node:child_process';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

/**
 * A build on Netlify (it sets NETLIFY=true) produces serverless functions instead of a Node server;
 * photos then live in Netlify Blobs, not in a folder (see src/server/uploads.ts).
 */
const ON_NETLIFY = process.env.NETLIFY === 'true';
/** Addresses Netlify gives the site: the main one and the ones of previews. */
const netlifyUrls = ON_NETLIFY ? [process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL].filter(Boolean) : [];

/** Production domain. Override with SITE_URL for a demo/staging host; on Netlify the site's own address is the default. */
const SITE_URL = env.SITE_URL || netlifyUrls[0] || 'https://healing.zt.ua';
/** Indexing is OFF unless SITE_INDEXING=true is set explicitly (see README). */
const INDEXING = env.SITE_INDEXING === 'true';

/**
 * Host names this site answers on. Astro trusts the Host / X-Forwarded-* headers only for these;
 * for any other name it treats the request as "localhost", and then every form in the admin panel
 * is rejected by the cross-site check. Add temporary or extra domains with ALLOWED_HOSTS=a.com,b.com.
 */
const siteHost = new URL(SITE_URL).hostname;
const allowedHosts = [...new Set([siteHost, `www.${siteHost}`, ...netlifyUrls.map((u) => new URL(u).hostname),
  ...(env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean)])];

/**
 * Build number shown in the admin panel: 1.01 for the first push to `main` after BUILD_BASE, then +0.01 per push.
 * Counted from git history along the main line, so a merged pull request is one step however many commits it has
 * (several commits pushed straight to `main` at once count one each). The time and date of the last commit
 * (Kyiv time, HHMMDDMM) follow as a third part: 1.05.01060912 is build 1.05 of 9 December, 01:06. Empty when git history is not available.
 */
const BUILD_BASE = '0e04f19';
function buildNumber() {
  try {
    const git = (args, extraEnv = {}) =>
      execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, ...extraEnv } }).trim();
    const n = Number(git(['rev-list', '--count', '--first-parent', `${BUILD_BASE}..HEAD`]));
    if (!(n > 0)) return '';
    const stamp = git(['log', '-1', '--format=%cd', '--date=format-local:%H%M%d%m'], { TZ: 'Europe/Kyiv' });
    return `${(1 + n / 100).toFixed(2)}.${stamp}`;
  } catch {
    return '';
  }
}

export default defineConfig({
  site: SITE_URL,
  // Every page is rendered on request, from the content in the database (see src/server/store.ts).
  output: 'server',
  adapter: ON_NETLIFY ? netlify() : node({ mode: 'standalone' }),
  security: {
    allowedDomains: allowedHosts.map((hostname) => ({ hostname })),
  },
  // Both /x and /x/ reach the middleware, which sends an old address straight to its new one
  // and adds the closing slash itself (src/middleware.ts) — one redirect instead of two.
  trailingSlash: 'ignore',
  build: {
    format: 'directory',
    // Inline all CSS: removes render-blocking requests (≈20 KB gz per page, faster LCP on 4G)
    inlineStylesheets: 'always',
  },
  compressHTML: true,
  prefetch: {
    prefetchAll: false,
    defaultStrategy: 'hover',
  },
  image: {
    responsiveStyles: false,
  },
  vite: {
    define: {
      __SITE_INDEXING__: JSON.stringify(INDEXING),
      __NETLIFY__: JSON.stringify(ON_NETLIFY),
      __BUILD__: JSON.stringify(buildNumber()),
    },
  },
});
