import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { hachiApi } from './server/vite-plugin';

// VITE_ROUTER=memory builds a self-contained preview (relative asset paths, in-memory routing)
// for hosts that cannot rewrite URLs. Production on Vercel uses the default browser router.
const preview = process.env.VITE_ROUTER === 'memory';
const shim = fileURLToPath(new URL('./src/preview/crypto-shim.ts', import.meta.url));
export default defineConfig(({ mode }) => ({
  resolve: preview ? { alias: { 'node:crypto': shim, 'node:fs': shim, 'node:path': shim } } : undefined,
  define: { __PREVIEW__: JSON.stringify(preview) },
  plugins: [react(), hachiApi()],
  base: preview ? './' : '/',
  build: { target: 'es2020', sourcemap: mode !== 'production' },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node', testTimeout: 60000 },
}));
