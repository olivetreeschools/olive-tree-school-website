import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';
import { createLocalDevEnv, dispatchLocalPagesFunction } from './functions/_lib/localDevAdapter.ts';
import { generateRobotsTxt, generateSitemapXml, injectSeoIntoHtml } from './functions/_lib/seo.ts';

function cloudflarePagesDevPlugin(): Plugin {
  const env = createLocalDevEnv(process.cwd());
  return {
    name: 'cloudflare-pages-dev-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url === '/sitemap.xml') {
          const xml = await generateSitemapXml(env);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/xml; charset=utf-8');
          res.end(xml);
          return;
        }
        if (req.url === '/robots.txt') {
          const txt = await generateRobotsTxt(env);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end(txt);
          return;
        }
        if (!req.url?.startsWith('/api/')) {
          return next();
        }
        try {
          const host = req.headers.host || 'localhost:5173';
          const fullUrl = `http://${host}${req.url}`;
          const method = (req.method || 'GET').toUpperCase();
          const chunks: Buffer[] = [];
          if (method !== 'GET' && method !== 'HEAD') {
            await new Promise<void>((resolve) => {
              req.on('data', (chunk: Buffer) => chunks.push(chunk));
              req.on('end', () => resolve());
            });
          }
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(', '));
          }
          const body = chunks.length > 0 ? Buffer.concat(chunks) : undefined;
          const webReq = new Request(fullUrl, { method, headers, body });
          const webRes = await dispatchLocalPagesFunction(webReq, env);

          if (!webRes) {
            return next();
          }

          res.statusCode = webRes.status;
          const setCookies = (webRes.headers as unknown as { getSetCookie?: () => string[] }).getSetCookie?.() || [];
          webRes.headers.forEach((value, key) => {
            if (key.toLowerCase() !== 'set-cookie') {
              res.setHeader(key, value);
            }
          });
          if (setCookies.length > 0) {
            res.setHeader('Set-Cookie', setCookies);
          }
          const arrBuf = await webRes.arrayBuffer();
          res.end(Buffer.from(arrBuf));
        } catch (err: any) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ success: false, error: err?.message || 'Local dev API error' }));
        }
      });
    },
    async transformIndexHtml(html, ctx) {
      const reqUrl = `http://${ctx.server?.config.server.host || 'localhost'}:5174${ctx.originalUrl || '/'}`;
      return injectSeoIntoHtml(html, reqUrl, env);
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflarePagesDevPlugin()],
  build: {
    sourcemap: true,
  },
});
