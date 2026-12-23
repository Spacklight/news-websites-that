import type { Env } from './index';
import {
  verifyPassword,
  createSession,
  getSession,
  generateCsrf,
  validateCsrf,
  rateLimitLogin,
  clearLoginAttempts,
} from './auth';
import {
  getAllPosts,
  getPostBySlug,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  slugExists,
  sanitizeHtml,
  validateImageUrl,
  type Post,
} from './db';
import {
  renderPublicHome,
  renderPublicPost,
  renderAdminShell,
} from './views';
import { generateSitemap, generateRobots } from './seo';
import { generateAiDraft } from './ai';
import { pingGoogleOnPublish } from './indexing';

export async function handleRequest(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method;
  const siteUrl = env.SITE_URL || 'https://smartnews.de5.net';

  // Favicon
  if (path === '/favicon.svg') {
    return new Response(FAVICON_SVG, {
      headers: { 'content-type': 'image/svg+xml' },
    });
  }

  // Robots.txt (AI-search-engine friendly)
  if (path === '/robots.txt') {
    return new Response(generateRobots(siteUrl), {
      headers: { 'content-type': 'text/plain' },
    });
  }

  // Sitemap.xml (dynamic, updated on every request)
  if (path === '/sitemap.xml') {
    const posts = await getAllPosts(env.DB);
    return new Response(generateSitemap(posts, siteUrl), {
      headers: { 'content-type': 'application/xml' },
    });
  }

  // Public home page (server-rendered for SEO)
  if (path === '/' && method === 'GET') {
    const posts = await getAllPosts(env.DB);
    return new Response(renderPublicHome(posts, siteUrl), {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }

  // Public single post (server-rendered for SEO)
  if (method === 'GET') {
    const slugMatch = path.match(/^\/news\/([a-z0-9-]+)$/);
    if (slugMatch) {
      const slug = slugMatch[1];
      const post = await getPostBySlug(env.DB, slug);
      if (!post) {
        return new Response('Not found', { status: 404 });
      }
      return new Response(renderPublicPost(post, siteUrl), {
        headers: { 'content-type': 'text/html; charset=utf-8' },
      });
    }
  }

  // Admin shell
  if (path === '/admin' && method === 'GET') {
    const session = await getSession(request, env);
    return new Response(renderAdminShell(!!session, siteUrl), {
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }

  // Admin login
  if (path === '/admin/login' && method === 'POST') {
    const ip = request.headers.get('cf-connecting-ip') || 'unknown';
    if (!(await rateLimitLogin(ip))) {
      return new Response(
        JSON.stringify({ error: 'Too many login attempts. Try again later.' }),
        { status: 429, headers: { 'content-type': 'application/json' } }
      );
    }

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const password: string = String(body.password || '');
    const csrf: string = String(body.csrf_token || '');

    if (!validateCsrf(csrf)) {
      return new Response(
        JSON.stringify({ error: 'Invalid CSRF token' }),
        { status: 403, headers: { 'content-type': 'application/json' } }
      );
    }

    if (!(await verifyPassword(password, env))) {
      return new Response(
        JSON.stringify({ error: 'Invalid password' }),
        { status: 401, headers: { 'content-type': 'application/json' } }
      );
    }

    clearLoginAttempts(ip);
    const token = await createSession(env);

    return new Response(
      JSON.stringify({ ok: true }),
      {
        headers: {
          'content-type': 'application/json',
          'set-cookie': `session=${token}; HttpOnly; SameSite=Lax; Secure; Path=/; Max-Age=86400`,
        },
      }
    );
  }

  // Admin logout
  if (path === '/admin/logout' && method === 'POST') {
    return new Response(
      JSON.stringify({ ok: true }),
      {
        headers: {
          'content-type': 'application/json',
          'set-cookie': 'session=; HttpOnly; SameSite=Lax; Secure; Path=/; Max-Age=0',
        },
      }
    );
  }

  // Require authentication for all API routes below
  const session = await getSession(request, env);
  if (!session) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { 'content-type': 'application/json' } }
    );
  }

  // List all posts (admin)
  if (path === '/api/posts' && method === 'GET') {
    const { results } = await env.DB
      .prepare('SELECT * FROM posts ORDER BY created_at DESC')
      .all<Post>();
    return new Response(JSON.stringify({ posts: results ?? [] }), {
      headers: { 'content-type': 'application/json' },
    });
  }

  // Create post
  if (path === '/api/posts' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const csrf = String(body.csrf_token || '');
    if (!validateCsrf(csrf)) {
      return new Response(
        JSON.stringify({ error: 'Invalid CSRF token' }),
        { status: 403, headers: { 'content-type': 'application/json' } }
      );
    }

    const title: string = String(body.title || '');
    const slug: string = String(body.slug || '');
    const bodyHtml: string = sanitizeHtml(String(body.body || ''));
    const summary: string = sanitizeHtml(String(body.summary || ''));
    const imageUrl: string = String(body.image_url || '');
    const published: boolean =
      body.published === true || body.published === 'true';
    const metaTitle: string = String(body.meta_title || '');
    const metaDescription: string = String(body.meta_description || '');
    const author: string = String(body.author || 'SmartNews');

    if (!title || !slug) {
      return new Response(
        JSON.stringify({ error: 'Title and slug are required' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }
    if (imageUrl && !(await validateImageUrl(imageUrl))) {
      return new Response(
        JSON.stringify({ error: 'Invalid image URL' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }
    if (await slugExists(env.DB, slug)) {
      return new Response(
        JSON.stringify({ error: 'Slug already exists' }),
        { status: 409, headers: { 'content-type': 'application/json' } }
      );
    }

    const now = new Date().toISOString();
    const success = await createPost(env.DB, {
      title,
      slug,
      body: bodyHtml,
      summary,
      image_url: imageUrl,
      published: published ? 1 : 0,
      created_at: now,
      updated_at: now,
      meta_title: metaTitle,
      meta_description: metaDescription,
      author,
    });

    if (!success) {
      return new Response(
        JSON.stringify({ error: 'Failed to create post' }),
        { status: 500, headers: { 'content-type': 'application/json' } }
      );
    }

    // Immediately notify Google on publish (best-effort)
    if (published) {
      ctx.waitUntil(pingGoogleOnPublish(siteUrl));
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'content-type': 'application/json' },
    });
  }

  // Update post
  if ((method === 'POST' || method === 'PUT')) {
    const idMatch = path.match(/^\/api\/posts\/(\d+)$/);
    if (idMatch) {
      const id = parseInt(idMatch[1], 10);
      const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
      const csrf = String(body.csrf_token || '');
      if (!validateCsrf(csrf)) {
        return new Response(
          JSON.stringify({ error: 'Invalid CSRF token' }),
          { status: 403, headers: { 'content-type': 'application/json' } }
        );
      }

      const existing = await getPostById(env.DB, id);
      if (!existing) {
        return new Response(
          JSON.stringify({ error: 'Post not found' }),
          { status: 404, headers: { 'content-type': 'application/json' } }
        );
      }

      const title: string = String(body.title || existing.title);
      const slug: string = String(body.slug || existing.slug);
      const bodyHtml: string = sanitizeHtml(String(body.body ?? existing.body));
      const summary: string = sanitizeHtml(String(body.summary ?? existing.summary));
      const imageUrl: string = String(body.image_url ?? existing.image_url);
      const published: boolean =
        body.published === true ||
        body.published === 'true' ||
        existing.published === 1;
      const metaTitle: string = String(body.meta_title ?? existing.meta_title ?? '');
      const metaDescription: string = String(
        body.meta_description ?? existing.meta_description ?? ''
      );
      const author: string = String(body.author ?? existing.author);

      if (imageUrl && !(await validateImageUrl(imageUrl))) {
        return new Response(
          JSON.stringify({ error: 'Invalid image URL' }),
          { status: 400, headers: { 'content-type': 'application/json' } }
        );
      }
      if (slug !== existing.slug && (await slugExists(env.DB, slug))) {
        return new Response(
          JSON.stringify({ error: 'Slug already exists' }),
          { status: 409, headers: { 'content-type': 'application/json' } }
        );
      }

      const now = new Date().toISOString();
      await updatePost(env.DB, id, {
        title,
        slug,
        body: bodyHtml,
        summary,
        image_url: imageUrl,
        published: published ? 1 : 0,
        updated_at: now,
        meta_title: metaTitle,
        meta_description: metaDescription,
        author,
      });

      if (published) {
        ctx.waitUntil(pingGoogleOnPublish(siteUrl));
      }

      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'content-type': 'application/json' },
      });
    }
  }

  // Delete post
  if (method === 'DELETE') {
    const idMatch = path.match(/^\/api\/posts\/(\d+)$/);
    if (idMatch) {
      const id = parseInt(idMatch[1], 10);
      await deletePost(env.DB, id);
      return new Response(JSON.stringify({ ok: true }), {
        headers: { 'content-type': 'application/json' },
      });
    }
  }

  // AI draft generation (Gemini)
  if (path === '/api/ai-draft' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const csrf = String(body.csrf_token || '');
    if (!validateCsrf(csrf)) {
      return new Response(
        JSON.stringify({ error: 'Invalid CSRF token' }),
        { status: 403, headers: { 'content-type': 'application/json' } }
      );
    }

    const prompt: string = String(body.prompt || '');
    if (!prompt) {
      return new Response(
        JSON.stringify({ error: 'Prompt is required' }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }

    const draft = await generateAiDraft(prompt, env.GEMINI_API_KEY);
    return new Response(JSON.stringify({ draft }), {
      headers: { 'content-type': 'application/json' },
    });
  }

  // CSRF token endpoint
  if (path === '/api/csrf' && method === 'GET') {
    const token = generateCsrf();
    return new Response(JSON.stringify({ csrf_token: token }), {
      headers: { 'content-type': 'application/json' },
    });
  }

  return new Response('Not found', { status: 404 });
}

const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0055FF"/><path d="M8 10h16v12H8z" fill="white"/><path d="M12 14h8v2h-8zM12 18h8v2h-8z" fill="#0055FF"/></svg>`;