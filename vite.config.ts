import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

/** Runs the same /api functions during `npm run dev` that Vercel runs in production. */
function localApi(): Plugin {
  return {
    name: 'local-api',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res) => {
        const name = (req.url || '').split('?')[0].replace(/\W/g, '');
        try {
          const mod = await server.ssrLoadModule(`/api/${name}.js`);
          const chunks: Buffer[] = [];
          for await (const c of req) chunks.push(c as Buffer);
          const out: Response = await mod[req.method!](new Request(`http://local/api${req.url}`, { method: req.method, headers: req.headers as Record<string, string>, body: req.method === 'GET' ? undefined : Buffer.concat(chunks) }));
          res.statusCode = out.status;
          out.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(await out.text());
        } catch (e) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: String(e) }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, { ...loadEnv(mode, process.cwd(), ''), ...process.env });
  return {
    base: mode === 'preview' ? './' : '/',
    plugins: [react(), localApi()],
    // No source maps, always minified: the live site never serves the original source.
    build: { sourcemap: false, minify: true, chunkSizeWarningLimit: 700 },
  };
});
