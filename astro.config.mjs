// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import { loadEnv } from 'vite';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

/** Production domain. Override with SITE_URL for a demo/staging host. */
const SITE_URL = env.SITE_URL || 'https://healing.zt.ua';
/** Indexing is OFF unless SITE_INDEXING=true is set explicitly (see README). */
const INDEXING = env.SITE_INDEXING === 'true';

/**
 * Host names this site answers on. Astro trusts the Host / X-Forwarded-* headers only for these;
 * for any other name it treats the request as "localhost", and then every form in the admin panel
 * is rejected by the cross-site check. Add temporary or extra domains with ALLOWED_HOSTS=a.com,b.com.
 */
const siteHost = new URL(SITE_URL).hostname;
const allowedHosts = [siteHost, `www.${siteHost}`, ...(env.ALLOWED_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean)];

export default defineConfig({
  site: SITE_URL,
  // Every page is rendered by Node on request, from the content in the database (see src/server/store.ts).
  output: 'server',
  adapter: node({ mode: 'standalone' }),
  security: {
    allowedDomains: allowedHosts.map((hostname) => ({ hostname })),
  },
  trailingSlash: 'always',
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
    },
  },
});
