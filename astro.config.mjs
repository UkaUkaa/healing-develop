// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { loadEnv } from 'vite';
import { htaccess } from './integrations/htaccess.mjs';

const env = loadEnv(process.env.NODE_ENV ?? 'production', process.cwd(), '');

/** Production domain. Override with SITE_URL for a demo/staging host. */
const SITE_URL = env.SITE_URL || 'https://healing.zt.ua';
/** Indexing is OFF unless SITE_INDEXING=true is set explicitly (see README). */
const INDEXING = env.SITE_INDEXING === 'true';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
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
  integrations: [
    sitemap({
      filter: (page) => !/\/(404|appointment)\/?$/.test(page),
    }),
    htaccess({ indexing: INDEXING }),
  ],
});
