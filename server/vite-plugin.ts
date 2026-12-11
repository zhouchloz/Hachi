import type { Plugin, Connect } from 'vite';
import type { ServerResponse } from 'node:http';
import { handleApi } from './lib/app';
import { getEnv } from './lib/env';

/** Serves /api/* from the same handler the Vercel function uses, in `vite dev` and `vite preview`. */
export function hachiApi(): Plugin {
  const mw: Connect.NextHandleFunction = (req, res: ServerResponse, next) => {
    if (!req.url?.startsWith('/api/')) return next();
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', async () => {
      try {
        const url = new URL(req.url!, `http://${req.headers.host}`);
        const out = await handleApi({ method: req.method ?? 'GET', path: url.pathname, query: Object.fromEntries(url.searchParams), headers: req.headers as Record<string, string>, rawBody: Buffer.concat(chunks).toString('utf8'), ip: req.socket.remoteAddress ?? undefined, origin: url.origin }, getEnv());
        res.statusCode = out.status;
        res.setHeader('Cache-Control', 'no-store');
        for (const [k, v] of Object.entries(out.headers ?? {})) res.setHeader(k, v);
        if (out.html != null) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(out.html); }
        else { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(out.body == null ? '' : JSON.stringify(out.body)); }
      } catch (e) { res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: { code: 'server_error', message: 'Something went wrong.' } })); console.error(e); }
    });
  };
  return { name: 'hachi-api', configureServer(s) { s.middlewares.use(mw); }, configurePreviewServer(s) { s.middlewares.use(mw); } };
}
