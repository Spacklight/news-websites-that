import { serveAsset } from 'cloudflare:assets';
import { handleRequest } from './routes';

export interface Env {
  DB: D1Database;
  ADMIN_PASSWORD: string;
  GEMINI_API_KEY: string;
  DB_ID: string;
  SITE_URL?: string;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Startup health check: ensure D1 binding exists
    if (!env.DB) {
      return new Response(
        'D1 database binding is missing. Bind a D1 database named DB in wrangler.toml and set DB_ID.',
        { status: 500 }
      );
    }

    // Serve static assets from /public directory
    const assetPath = url.pathname;
    if (
      assetPath === '/favicon.svg' ||
      assetPath === '/index.html' ||
      assetPath === '/admin.html' ||
      assetPath.startsWith('/assets/')
    ) {
      return serveAsset(request, env, {
        cacheControl: { browserTTL: 3600, edgeTTL: 3600 },
      });
    }

    // Dynamic API and page routes
    return handleRequest(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;