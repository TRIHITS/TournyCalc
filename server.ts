import dns from 'dns';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const APP_BACKEND_IDENTITY = 'D.A.G TournyCalc — Free Fire Tournament Manager';

function isPrivateOrBlockedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized.startsWith('::ffff:')) {
    return isPrivateOrBlockedIp(normalized.slice(7));
  }
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function resolveSafePublicUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS image URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs with embedded credentials are not allowed.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are not allowed.');
  }
  if (net.isIP(host)) {
    if (isPrivateOrBlockedIp(host)) {
      throw new Error('Private IP addresses are not allowed.');
    }
    return parsed;
  }
  const records = await dns.promises.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error('Resolved host address is blocked.');
  }
  return parsed;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1.5mb' }));

  app.get('/api/app-meta', (_req, res) => {
    res.json({
      identity: APP_BACKEND_IDENTITY,
      interactive: false,
    });
  });

  app.get('/api/image-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 2048) {
      res.status(400).json({ error: 'Missing or invalid image URL.' });
      return;
    }
    try {
      let currentUrl = await resolveSafePublicUrl(rawUrl);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      let upstream: globalThis.Response;
      try {
        upstream = await fetch(currentUrl.toString(), {
          signal: controller.signal,
          redirect: 'manual',
          headers: { Accept: 'image/*' },
        });
        if (upstream.status >= 300 && upstream.status < 400) {
          const location = upstream.headers.get('location');
          if (!location) {
            throw new Error('Invalid redirect from image server.');
          }
          currentUrl = await resolveSafePublicUrl(
            new URL(location, currentUrl).toString()
          );
          upstream = await fetch(currentUrl.toString(), {
            signal: controller.signal,
            redirect: 'error',
            headers: { Accept: 'image/*' },
          });
        }
      } finally {
        clearTimeout(timer);
      }

      if (!upstream.ok) {
        res.status(502).json({ error: 'Remote image could not be fetched.' });
        return;
      }
      const contentType = (upstream.headers.get('content-type') || '')
        .split(';')[0]
        .trim()
        .toLowerCase();
      if (
        !contentType.startsWith('image/') ||
        contentType === 'image/svg+xml'
      ) {
        res.status(415).json({ error: 'URL did not return a raster image.' });
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || '0');
      const maxBytes = 8 * 1024 * 1024;
      if (contentLength > maxBytes) {
        res.status(413).json({ error: 'Image exceeds 8MB limit.' });
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > maxBytes) {
        res.status(413).json({ error: 'Image exceeds 8MB limit.' });
        return;
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to proxy image.',
      });
    }
  });

  app.get('/api/offline-bundle', async (_req, res) => {
    try {
      const prebuiltDist = path.resolve(
        __dirname,
        'dist',
        'dag-tournycalc-offline.html'
      );
      const prebuiltLocal = path.resolve(
        __dirname,
        'offline-build',
        'dag-tournycalc-offline.html'
      );
      let targetPath = fs.existsSync(prebuiltDist)
        ? prebuiltDist
        : fs.existsSync(prebuiltLocal)
          ? prebuiltLocal
          : '';

      if (!targetPath) {
        const mod = (await import('./scripts/build-offline.mjs')) as {
          buildOfflineHtmlBundle: () => Promise<string>;
        };
        targetPath = await mod.buildOfflineHtmlBundle();
      }

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="TournyCalc-Offline.html"'
      );
      res.sendFile(targetPath);
    } catch (err) {
      console.error('Offline bundle error:', err);
      res.status(500).json({ error: 'Could not generate offline app bundle.' });
    }
  });

  let viteHandler: express.RequestHandler | null = null;
  const viteReadyPromise =
    process.env.NODE_ENV !== 'production'
      ? createViteServer({
          server: { middlewareMode: true, hmr: false },
          appType: 'spa',
        }).then((vite) => {
          viteHandler = vite.middlewares;
        })
      : Promise.resolve();

  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(`const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== 'undefined') {
  document.querySelectorAll('style[data-vite-dev-id]').forEach((el) => {
    sheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute('data-vite-dev-id'), el);
  });
}
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id="' + CSS.escape(id) + '"]').forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends (typeof HTMLElement !== 'undefined' ? HTMLElement : class {}) {
  close() {
    this.parentNode?.removeChild(this);
  }
}
if (typeof customElements !== 'undefined' && !customElements.get('vite-error-overlay')) {
  customElements.define('vite-error-overlay', ErrorOverlay);
}
`);
    });

    app.use((req, res, next) => {
      if (req.path === '/manifest.json') {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
      } else if (req.path === '/sw.js') {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Service-Worker-Allowed', '/');
      }
      if (viteHandler) {
        viteHandler(req, res, next);
        return;
      }
      viteReadyPromise
        .then(() => {
          if (viteHandler) {
            viteHandler(req, res, next);
          } else {
            next();
          }
        })
        .catch(next);
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith(`${path.sep}sw.js`)) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Service-Worker-Allowed', '/');
          } else if (filePath.endsWith(`${path.sep}manifest.json`)) {
            res.setHeader('Cache-Control', 'no-cache');
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tourny Calc server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
