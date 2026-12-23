import type { Post } from './db';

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

export function generateJsonLd(post: Post, siteUrl: string): string {
  const imageUrl = post.image_url
    ? post.image_url.startsWith('http')
      ? post.image_url
      : `${siteUrl}${post.image_url}`
    : `${siteUrl}/favicon.svg`;

  const article: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: post.title,
    image: imageUrl,
    datePublished: post.created_at,
    dateModified: post.updated_at,
    author: { '@type': 'Organization', name: post.author || 'SmartNews' },
    publisher: {
      '@type': 'Organization',
      name: 'SmartNews',
      logo: { '@type': 'ImageObject', url: `${siteUrl}/favicon.svg` },
    },
    description: post.meta_description || post.summary || '',
    url: `${siteUrl}/news/${post.slug}`,
  };

  return `<script type="application/ld+json">${JSON.stringify(article)}</script>`;
}

export function generateMetaTags(
  post: Post | null,
  siteUrl: string,
  isHome: boolean = false
): string {
  const title = isHome
    ? 'SmartNews - Latest News & Announcements'
    : post?.meta_title || post?.title || 'SmartNews';
  const description = isHome
    ? 'Publish and read the latest news and announcements on SmartNews, powered by Cloudflare Workers and D1.'
    : post?.meta_description || post?.summary || '';
  const canonical = isHome ? siteUrl : `${siteUrl}/news/${post?.slug}`;
  const image = isHome
    ? `${siteUrl}/favicon.svg`
    : post?.image_url
      ? post.image_url.startsWith('http')
        ? post.image_url
        : `${siteUrl}${post.image_url}`
      : `${siteUrl}/favicon.svg`;

  return `
    <title>${escapeHtml(title)}</title>
    <meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width, initial-scale=1"/>
    <meta name="robots" content="index, follow"/>
    <meta name="googlebot" content="index, follow"/>
    <meta name="bingbot" content="index, follow"/>
    <meta name="description" content="${escapeHtml(description)}"/>
    <meta name="author" content="${escapeHtml(post?.author || 'SmartNews')}"/>
    <link rel="canonical" href="${escapeHtml(canonical)}"/>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg"/>
    <meta property="og:type" content="${isHome ? 'website' : 'article'}"/>
    <meta property="og:title" content="${escapeHtml(title)}"/>
    <meta property="og:description" content="${escapeHtml(description)}"/>
    <meta property="og:image" content="${escapeHtml(image)}"/>
    <meta property="og:url" content="${escapeHtml(canonical)}"/>
    <meta property="og:site_name" content="SmartNews"/>
    <meta name="twitter:card" content="summary_large_image"/>
    <meta name="twitter:title" content="${escapeHtml(title)}"/>
    <meta name="twitter:description" content="${escapeHtml(description)}"/>
    <meta name="twitter:image" content="${escapeHtml(image)}"/>
    ${post ? generateJsonLd(post, siteUrl) : ''}
  `;
}

export function generateSitemap(posts: Post[], siteUrl: string): string {
  const urls = posts
    .map(
      (p) => `
    <url>
      <loc>${escapeHtml(`${siteUrl}/news/${p.slug}`)}</loc>
      <lastmod>${escapeHtml(p.updated_at)}</lastmod>
      <changefreq>daily</changefreq>
      <priority>${p.published ? 0.8 : 0.3}</priority>
    </url>
    `
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>`;
}

export function generateRobots(siteUrl: string): string {
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/
Sitemap: ${siteUrl}/sitemap.xml

User-agent: Googlebot
Allow: /

User-agent: Bingbot
Allow: /

User-agent: GPTBot
Allow: /

User-agent: Google-Extended
Allow: /

User-agent: CCBot
Allow: /

User-agent: PerplexityBot
Allow: /`;
}