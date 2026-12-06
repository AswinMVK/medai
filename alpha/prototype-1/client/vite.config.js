import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { actionPages, doctorActionPages, wearableModels } from './src/actionPages.js';

const actionDirectory = fileURLToPath(new URL('../actons/', import.meta.url));
const guidePages = Array.from(
  new Map([...actionPages, ...doctorActionPages, ...wearableModels].map((page) => [page.filename, page])).values()
);
const guidePagesByFilename = new Map(guidePages.map((page) => [page.filename, page]));

function actionPagesPlugin() {
  return {
    name: 'pelvicare-action-pages',
    configureServer(server) {
      server.middlewares.use('/actons', (request, response, next) => {
        if (request.method !== 'GET' && request.method !== 'HEAD') return next();

        let filename;
        try {
          filename = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname).replace(/^\/+/, '');
        } catch (error) {
          return next(error);
        }

        const page = guidePagesByFilename.get(filename);
        if (!page) {
          response.statusCode = 404;
          response.end('Guide page not found.');
          return;
        }

        let content;
        try {
          content = readFileSync(resolve(actionDirectory, page.filename));
        } catch (error) {
          return next(error);
        }

        response.statusCode = 200;
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        if (request.method === 'HEAD') return response.end();
        return response.end(content);
      });
    },
    buildStart() {
      for (const page of guidePages) {
        this.emitFile({
          type: 'asset',
          fileName: `actons/${page.filename}`,
          source: readFileSync(resolve(actionDirectory, page.filename))
        });
      }
    }
  };
}

export default defineConfig({
  plugins: [react(), actionPagesPlugin()],
  server: { port: 5173 },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/three/')) return 'three';
          if (id.includes('/node_modules/recharts/')) return 'recharts';
          if (
            id.includes('/node_modules/victory-vendor/') ||
            id.includes('/node_modules/d3-')
          ) return 'chart-vendor';
        }
      }
    }
  }
});
