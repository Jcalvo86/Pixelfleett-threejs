import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';

function serveWorkspaceDocsPlugin(): Plugin {
  const docsRoot = fileURLToPath(new URL('../docs', import.meta.url));
  const portalIndex = fileURLToPath(new URL('../index.html', import.meta.url));

  const handler = (
    reqUrl: string | undefined,
    referer: string | undefined,
    res: { setHeader: (k: string, v: string) => void; end: (b: Buffer | string) => void },
    next: () => void,
  ) => {
    const clean = (reqUrl ?? '').split('?')[0];
    const fromDocs = Boolean(referer && (referer.includes('/docs/') || referer.includes('/portal.html')));
    if (clean === '/portal.html' || (clean === '/index.html' && fromDocs)) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(fs.readFileSync(portalIndex));
      return;
    }
    if (!clean.startsWith('/docs/')) {
      next();
      return;
    }
    const rel = decodeURIComponent(clean.slice('/docs/'.length));
    const full = path.resolve(docsRoot, rel);
    if (!full.startsWith(docsRoot) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      next();
      return;
    }
    if (full.endsWith('.html')) res.setHeader('Content-Type', 'text/html; charset=utf-8');
    else if (full.endsWith('.css')) res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.end(fs.readFileSync(full));
  };

  return {
    name: 'serve-workspace-docs',
    configureServer(server) {
      server.middlewares.use((req, res, next) => handler(req.url, req.headers.referer, res, next));
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => handler(req.url, req.headers.referer, res, next));
    },
  };
}

export default defineConfig({
  plugins: [
    serveWorkspaceDocsPlugin(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'PixelFleet TD',
        short_name: 'PixelFleet',
        description: 'Estrategia naval táctica modular 3D con estética Pixel Art.',
        display: 'fullscreen',
        orientation: 'landscape',
        background_color: '#0d131a',
        theme_color: '#0d131a',
        icons: [
          {
            src: '/icons/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,glb,json}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  resolve: {
    alias: {
      '@core': fileURLToPath(new URL('./src/core', import.meta.url)),
      '@assets': fileURLToPath(new URL('./src/assets', import.meta.url)),
      '@render': fileURLToPath(new URL('./src/render', import.meta.url)),
      '@hex': fileURLToPath(new URL('./src/hex', import.meta.url)),
      '@data': fileURLToPath(new URL('./src/data', import.meta.url)),
      '@assembly': fileURLToPath(new URL('./src/assembly', import.meta.url)),
      '@input': fileURLToPath(new URL('./src/input', import.meta.url)),
      '@combat': fileURLToPath(new URL('./src/combat', import.meta.url)),
      '@ui': fileURLToPath(new URL('./src/ui', import.meta.url)),
      '@vfx': fileURLToPath(new URL('./src/vfx', import.meta.url)),
      '@screens': fileURLToPath(new URL('./src/screens', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'three-vendor': ['three'],
        },
      },
    },
  },
  server: {
    port: 5178,
    strictPort: true,
    host: true,
  },
});
