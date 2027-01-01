import { defineConfig, loadEnv } from 'vite';
import food from './api/food.mjs';
import estimate from './api/estimate.mjs';

const routes = new Map([['/api/food', food], ['/api/estimate', estimate]]);

export default defineConfig(({ mode }) => {
  // Only the server sees these values. Vite exposes no variables without its public prefix.
  const env = loadEnv(mode, process.cwd(), '');
  for (const name of ['OPENAI_API_KEY', 'PHOTO_ACCESS_CODE', 'OPENAI_VISION_MODEL']) {
    if (env[name] && !process.env[name]) process.env[name] = env[name];
  }

  const api = (request, response, next) => {
    const url = new URL(request.url, 'http://localhost');
    const handler = routes.get(url.pathname);
    if (!handler) return next();
    request.query = Object.fromEntries(url.searchParams);
    response.status = code => { response.statusCode = code; return response; };
    response.json = value => {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(value));
    };

    const run = async () => {
      if (request.method === 'POST') {
        const chunks = [];
        let size = 0;
        for await (const chunk of request) {
          size += chunk.length;
          if (size > 2_050_000) return response.status(413).json({ message: 'Photo is too large.' });
          chunks.push(chunk);
        }
        try {
          request.body = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          return response.status(400).json({ message: 'Invalid JSON.' });
        }
      }
      await handler(request, response);
    };
    run().catch(next);
  };
  return {
    plugins: [{
      name: 'local-api',
      configureServer(server) { server.middlewares.use(api); },
      configurePreviewServer(server) { server.middlewares.use(api); },
    }],
  };
});
