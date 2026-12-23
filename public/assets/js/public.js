async function loadNews() {
  try {
    const res = await fetch('/api/posts');
    const data = await res.json();
    const container = document.getElementById('newsGrid');
    if (!container) return;

    container.innerHTML = (data.posts || []).map((p) => {
      const image = p.image_url
        ? `<img src="${escapeHtml(p.image_url)}" alt="" class="w-full h-48 object-cover rounded mb-3">`
        : '';
      return `
        <article class="bg-white rounded-lg border p-4">
          ${image}
          <h3 class="text-lg font-bold"><a href="/news/${escapeHtml(p.slug)}">${escapeHtml(p.title)}</a></h3>
          <p class="text-slate-600 mb-2">${escapeHtml(p.summary)}</p>
          <time class="text-xs text-slate-500">${new Date(p.created_at).toLocaleDateString()}</time>
        </article>
      `;
    }).join('');
  } catch (err) {
    console.error('Failed to load news', err);
  }
}

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[c] || c;
  });
}

loadNews();