/**
 * Vercel serverless entry. `npm run build:api` bundles this file, with the server code and the content libraries, into
 * api/index.js, which is what Vercel runs (one self-contained ES module, so nothing has to be resolved at run time).
 * vercel.json rewrites /api/* here and passes the original path in ?__path=.
 * The body is read as a raw string because webhook signatures are computed over the exact bytes.
 */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleApi } from './lib/app';
import { getEnv } from './lib/env';

export const config = { api: { bodyParser: false } };

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(typeof c === 'string' ? Buffer.from(c) : c);
    const proto = (req.headers['x-forwarded-proto'] as string) || 'https';
    const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
    const url = new URL(req.url ?? '/', `${proto}://${host}`);
    const path = '/api/' + (url.searchParams.get('__path') ?? '').replace(/^\/+/, '');
    url.searchParams.delete('__path');
    const out = await handleApi({ method: req.method ?? 'GET', path, query: Object.fromEntries(url.searchParams), headers: req.headers as Record<string, string>, rawBody: Buffer.concat(chunks).toString('utf8'), ip: ((req.headers['x-forwarded-for'] as string) || '').split(',')[0].trim() || undefined, origin: process.env.APP_URL || url.origin }, getEnv());
    res.statusCode = out.status;
    res.setHeader('Cache-Control', 'no-store');
    for (const [k, v] of Object.entries(out.headers ?? {})) res.setHeader(k, v);
    if (out.html != null) { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(out.html); }
    else { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(out.body == null ? '' : JSON.stringify(out.body)); }
  } catch (e) {
    console.error(e);
    res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: { code: 'server_error', message: 'Something went wrong.' } }));
  }
}
