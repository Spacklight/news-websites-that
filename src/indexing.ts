export async function pingGoogleOnPublish(siteUrl: string): Promise<void> {
  const sitemapUrl = siteUrl.replace(/\/$/, '') + '/sitemap.xml';
  try {
    await fetch(`https://www.google.com/ping?sitemap=${encodeURIComponent(sitemapUrl)}`, {
      method: 'GET',
    });
  } catch {
    // Best-effort only; indexing is ultimately Google's decision
  }
}