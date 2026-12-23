import type { Post } from './db';
import { generateMetaTags } from './seo';
import { generateCsrf } from './auth';

function escapeHtml(text: string): string {
  return String(text ?? '').replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] ?? c;
  });
}

export function renderPublicHome(posts: Post[], siteUrl: string): string {
  const meta = generateMetaTags(null, siteUrl, true);

  const cards = posts
    .map(
      (p) => `
    <article class="news-card">
      ${
        p.image_url
          ? `<img src="${p.image_url.startsWith('http') ? p.image_url : siteUrl + p.image_url}" alt="${escapeHtml(p.title)}" class="news-image"/>`
          : `<div class="news-image placeholder"></div>`
      }
      <div class="news-content">
        <h2><a href="/news/${p.slug}">${escapeHtml(p.title)}</a></h2>
        <p>${escapeHtml(p.summary || p.body.slice(0, 160))}</p>
        <time>${new Date(p.created_at).toLocaleDateString()}</time>
      </div>
    </article>
    `
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
${meta}
<script src="https://cdn.tailwindcss.com"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/public.css">
<style>
body { font-family: 'Inter', sans-serif; background: #f8fafc; color: #0f172a; }
.news-card { background: #fff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; transition: transform 0.2s; }
.news-card:hover { transform: translateY(-4px); }
.news-image { width: 100%; height: 200px; object-fit: cover; background: #e2e8f0; }
.news-content { padding: 1.5rem; }
h2 a { color: #0f172a; text-decoration: none; font-weight: 800; }
h2 a:hover { color: #0055ff; }
</style>

  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="generator" content="Nemotron Studio">
</head>
<body class="min-h-screen">
<nav class="sticky top-0 z-50 bg-white/90 backdrop-blur border-b">
  <div class="max-w-7xl mx-auto px-4 flex justify-between items-center h-16">
    <div class="font-bold text-xl tracking-tight text-blue-600">SmartNews</div>
    <div class="flex gap-4">
      <a href="/" class="text-blue-600 hover:underline">Home</a>
      <a href="/sitemap.xml" class="text-sm text-slate-500 hover:underline">Sitemap</a>
    </div>
  </div>
</nav>
<main class="max-w-7xl mx-auto px-4 py-8">
  <h1 class="text-3xl font-bold mb-6">Latest News &amp; Announcements</h1>
  <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
    ${cards || '<p class="col-span-3 text-slate-500">No published news yet.</p>'}
  </div>
</main>
</body>
</html>`;
}

export function renderPublicPost(post: Post, siteUrl: string): string {
  const meta = generateMetaTags(post, siteUrl);

  return `<!DOCTYPE html>
<html lang="en">
<head>
${meta}
<script src="https://cdn.tailwindcss.com"></script>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/css/public.css">
<style>
body { font-family: 'Inter', sans-serif; background: #f8fafc; color: #0f172a; }
.prose { line-height: 1.7; }
</style>
</head>
<body class="min-h-screen">
<nav class="sticky top-0 z-50 bg-white/90 backdrop-blur border-b">
  <div class="max-w-7xl mx-auto px-4 flex justify-between items-center h-16">
    <div class="font-bold text-xl tracking-tight text-blue-600">SmartNews</div>
    <a href="/" class="text-blue-600 hover:underline">← Back to Home</a>
  </div>
</nav>
<main class="max-w-3xl mx-auto px-4 py-8">
  <article>
    <header class="mb-8">
      ${
        post.image_url
          ? `<img src="${post.image_url.startsWith('http') ? post.image_url : siteUrl + post.image_url}" alt="${escapeHtml(post.title)}" class="w-full h-64 object-cover rounded-lg mb-4"/>`
          : ''
      }
      <h1 class="text-4xl font-bold mb-2">${escapeHtml(post.title)}</h1>
      <div class="flex items-center gap-4 text-sm text-slate-500 mb-6">
        <span>${escapeHtml(post.author || 'SmartNews')}</span>
        <time>${new Date(post.created_at).toLocaleDateString()}</time>
      </div>
    </header>
    <div class="prose">${post.body}</div>
  </article>
</main>
</body>
</html>`;
}

export function renderAdminShell(authenticated: boolean, siteUrl: string): string {
  const csrf = generateCsrf();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <title>SmartNews Admin</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/assets/css/admin.css">
  <style>
    body { font-family: 'Inter', sans-serif; background: #f8fafc; color: #0f172a; }
  </style>
</head>
<body class="h-screen flex overflow-hidden">
  <aside class="w-64 bg-slate-900 text-white hidden md:flex flex-col">
    <div class="p-6 font-bold text-xl tracking-tight">SmartNews Admin</div>
    <nav class="flex-1 p-4 space-y-2">
      <a href="#" class="block px-4 py-2 rounded bg-blue-600 text-white">Posts</a>
      <a href="#" class="block px-4 py-2 rounded hover:bg-slate-800 text-slate-300">AI Drafts</a>
      <a href="#" class="block px-4 py-2 rounded hover:bg-slate-800 text-slate-300">Settings</a>
    </nav>
    <div class="p-4">
      <button id="logoutBtn" class="w-full px-4 py-2 rounded bg-red-600 text-white">Logout</button>
    </div>
  </aside>
  <div class="flex-1 flex flex-col overflow-hidden">
    <header class="h-16 border-b flex items-center justify-between px-6 bg-white">
      <div class="font-bold text-lg">Dashboard</div>
      <div class="text-sm text-slate-500">${escapeHtml(siteUrl)}</div>
    </header>
    <main class="flex-1 overflow-y-auto p-8">
      <div id="app">
        ${authenticated ? renderAdminDashboard(csrf) : renderAdminLogin(csrf)}
      </div>
    </main>
  </div>
  <script>window.__CSRF__='${escapeHtml(csrf)}';</script>
  <script src="/assets/js/admin.js"></script>

<!-- Built with Nemotron Studio -->
<div data-nemotron-studio-signature="true" style="display:flex;justify-content:center;align-items:center;padding:18px 16px 26px;font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif;">
  <span style="display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:999px;font-size:11.5px;font-weight:500;letter-spacing:0.01em;color:rgba(120,126,138,0.92);background:rgba(128,128,128,0.08);border:1px solid rgba(128,128,128,0.2);backdrop-filter:blur(6px);">
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="12 2 21 7 21 17 12 22 3 17 3 7 12 2"></polygon>
      <circle cx="12" cy="12" r="2.5"></circle>
    </svg>
    <span>Crafted in <strong style="font-weight:600;color:inherit;">Nemotron Studio</strong></span>
  </span>
</div>
</body>
</html>`;
}

function renderAdminLogin(csrf: string): string {
  return `<div class="max-w-md mx-auto mt-20">
    <div class="bg-white p-8 rounded-lg shadow border">
      <h2 class="text-2xl font-bold mb-6">Admin Login</h2>
      <form id="loginForm" class="space-y-4">
        <input type="hidden" name="csrf_token" value="${escapeHtml(csrf)}"/>
        <div>
          <label class="block text-sm font-medium mb-1">Password</label>
          <input type="password" name="password" required class="w-full px-4 py-2 border rounded"/>
        </div>
        <button type="submit" class="w-full bg-blue-600 text-white px-4 py-2 rounded">Sign In</button>
      </form>
      <p id="loginError" class="text-red-500 text-sm mt-2 hidden"></p>
    </div>
  </div>`;
}

function renderAdminDashboard(csrf: string): string {
  return `<div class="grid grid-cols-1 lg:grid-cols-12 gap-8">
    <div class="lg:col-span-8">
      <div class="bg-white p-6 rounded-lg shadow border mb-6">
        <h3 class="text-xl font-bold mb-4">Create / Edit Post</h3>
        <form id="postForm" class="space-y-4">
          <input type="hidden" name="csrf_token" value="${escapeHtml(csrf)}"/>
          <input type="hidden" name="id" id="postId"/>

          <div>
            <label class="block text-sm font-medium mb-1">Title</label>
            <input type="text" name="title" id="title" required class="w-full px-4 py-2 border rounded"/>
          </div>

          <div>
            <label class="block text-sm font-medium mb-1">Slug</label>
            <input type="text" name="slug" id="slug" required class="w-full px-4 py-2 border rounded font-mono text-sm"/>
          </div>

          <div>
            <label class="block text-sm font-medium mb-1">Summary</label>
            <textarea name="summary" id="summary" rows="3" class="w-full px-4 py-2 border rounded"></textarea>
          </div>

          <div>
            <label class="block text-sm font-medium mb-1">Image URL</label>
            <input type="url" name="image_url" id="imageUrl" class="w-full px-4 py-2 border rounded"/>
          </div>

          <div>
            <label class="block text-sm font-medium mb-1">Body (HTML allowed)</label>
            <textarea name="body" id="body" rows="12" class="w-full px-4 py-2 border rounded font-mono text-sm"></textarea>
          </div>

          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium mb-1">Meta Title</label>
              <input name="meta_title" id="metaTitle" class="w-full px-4 py-2 border rounded"/>
            </div>
            <div>
              <label class="block text-sm font-medium mb-1">Meta Description</label>
              <input name="meta_description" id="metaDescription" class="w-full px-4 py-2 border rounded"/>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <input type="checkbox" name="published" id="published" class="rounded"/>
            <label class="text-sm">Publish now (notifies Google)</label>
          </div>

          <div class="flex gap-2">
            <button type="submit" id="saveBtn" class="bg-blue-600 text-white px-6 py-2 rounded">Save Post</button>
            <button type="button" id="aiDraftBtn" class="bg-purple-600 text-white px-6 py-2 rounded">Gemini Draft</button>
          </div>
          <p id="formStatus" class="text-sm mt-2"></p>
        </form>
      </div>

      <div class="bg-white p-6 rounded-lg shadow border">
        <h3 class="text-xl font-bold mb-4">All Posts</h3>
        <div id="postList" class="space-y-2"></div>
      </div>
    </div>

    <div class="lg:col-span-4">
      <div class="bg-white p-6 rounded-lg shadow border sticky top-24">
        <h3 class="text-xl font-bold mb-4">SEO Preview</h3>
        <div id="seoPreview" class="p-4 bg-slate-50 rounded border max-h-[600px] overflow-y-auto">
          <div class="text-sm font-bold">Title</div>
          <div id="prevTitle" class="text-lg font-bold mb-2"></div>
          <div class="text-sm text-slate-600 mb-4" id="prevDesc"></div>
          <a href="#" class="text-blue-600 text-sm underline">${siteUrl}/news/example-slug</a>
        </div>
      </div>
    </div>
  </div>`;
}