const csrf = window.__CSRF__ || '';
const base = window.location.origin;

async function fetchJson(path, options = {}) {
  const res = await fetch(base + path, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  return res.json();
}

async function loadCsrf() {
  try {
    const data = await fetchJson('/api/csrf');
    window.__CSRF__ = data.csrf_token;
    document.querySelectorAll('input[name="csrf_token"]').forEach((el) => {
      el.value = data.csrf_token;
    });
  } catch (err) {
    console.error('Failed to load CSRF token', err);
  }
}

// Login
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(loginForm);
    const res = await fetchJson('/admin/login', {
      method: 'POST',
      body: JSON.stringify({
        password: fd.get('password'),
        csrf_token: fd.get('csrf_token'),
      }),
    });
    const errorEl = document.getElementById('loginError');
    if (res.ok) {
      location.reload();
    } else {
      errorEl.textContent = res.error || 'Login failed';
      errorEl.classList.remove('hidden');
    }
  });
}

// Logout
const logoutBtn = document.getElementById('logoutBtn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', async () => {
    await fetchJson('/admin/logout', { method: 'POST' });
    location.reload();
  });
}

// Post CRUD
const postForm = document.getElementById('postForm');
const postList = document.getElementById('postList');
const saveBtn = document.getElementById('saveBtn');
const formStatus = document.getElementById('formStatus');
const aiDraftBtn = document.getElementById('aiDraftBtn');

let posts = [];

async function loadPosts() {
  try {
    const data = await fetchJson('/api/posts');
    posts = data.posts || [];
    renderPostList();
  } catch (err) {
    console.error('Failed to load posts', err);
  }
}

function renderPostList() {
  if (!postList) return;
  postList.innerHTML = posts
    .map(
      (p) => `
    <div class="p-3 border rounded bg-slate-50">
      <div class="font-bold">${escapeHtml(p.title)}</div>
      <div class="text-xs text-slate-500">${escapeHtml(p.slug)} · ${p.published ? 'Published' : 'Draft'}</div>
      <div class="mt-2 flex gap-2">
        <button onclick="editPost(${p.id})" class="text-xs text-blue-600">Edit</button>
        <button onclick="deletePost(${p.id})" class="text-xs text-red-600">Delete</button>
      </div>
    </div>
    `
    )
    .join('');
}

window.editPost = async (id) => {
  const p = posts.find((x) => x.id === id);
  if (!p) return;

  document.getElementById('postId').value = p.id;
  document.getElementById('title').value = p.title;
  document.getElementById('slug').value = p.slug;
  document.getElementById('summary').value = p.summary;
  document.getElementById('imageUrl').value = p.image_url;
  document.getElementById('body').value = p.body;
  document.getElementById('metaTitle').value = p.meta_title || '';
  document.getElementById('metaDescription').value = p.meta_description || '';
  document.getElementById('published').checked = p.published === 1;
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.deletePost = async (id) => {
  if (!confirm('Delete this post?')) return;
  try {
    await fetchJson(`/api/posts/${id}`, { method: 'DELETE' });
    await loadPosts();
  } catch (err) {
    alert('Delete failed: ' + err.message);
  }
};

if (postForm) {
  postForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    const fd = new FormData(postForm);
    const data = {
      id: fd.get('id') || undefined,
      title: fd.get('title'),
      slug: fd.get('slug'),
      body: fd.get('body'),
      summary: fd.get('summary'),
      image_url: fd.get('image_url'),
      published: fd.get('published') === 'on',
      meta_title: fd.get('meta_title'),
      meta_description: fd.get('meta_description'),
      csrf_token: fd.get('csrf_token'),
    };

    try {
      const res = await fetchJson('/api/posts', {
        method: 'POST',
        body: JSON.stringify(data),
      });

      if (res.ok) {
        formStatus.textContent = 'Saved successfully.';
        formStatus.className = 'text-sm mt-2 text-green-600';
        await loadPosts();
        postForm.reset();
        document.getElementById('postId').value = '';
        await loadCsrf();
      } else {
        formStatus.textContent = res.error || 'Save failed';
        formStatus.className = 'text-sm mt-2 text-red-600';
      }
    } catch (err) {
      formStatus.textContent = 'Save failed: ' + err.message;
      formStatus.className = 'text-sm mt-2 text-red-600';
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Post';
    }
  });
}

// AI Draft (Gemini)
if (aiDraftBtn) {
  aiDraftBtn.addEventListener('click', async () => {
    const prompt = prompt('Enter news topic or keywords for Gemini:');
    if (!prompt) return;

    aiDraftBtn.textContent = 'Generating...';
    aiDraftBtn.disabled = true;

    try {
      const res = await fetchJson('/api/ai-draft', {
        method: 'POST',
        body: JSON.stringify({ prompt, csrf_token: window.__CSRF__ }),
      });

      if (res.draft) {
        const lines = res.draft.split('\n');
        const firstLine = lines[0].replace(/^#+\s*/, '');
        document.getElementById('title').value = firstLine;
        document.getElementById('body').value = res.draft;
        formStatus.textContent = 'AI draft generated. Review before publishing.';
        formStatus.className = 'text-sm mt-2 text-purple-600';
        await loadCsrf();
      }
    } catch (err) {
      alert('AI draft failed: ' + err.message);
    } finally {
      aiDraftBtn.textContent = 'Gemini Draft';
      aiDraftBtn.disabled = false;
    }
  });
}

// SEO preview live update
['title', 'metaTitle', 'metaDescription', 'body', 'summary'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('input', updateSeoPreview);
});

function updateSeoPreview() {
  const titleEl = document.getElementById('prevTitle');
  const descEl = document.getElementById('prevDesc');
  const titleInput = document.getElementById('title');
  const descInput = document.getElementById('metaDescription');
  const summaryInput = document.getElementById('summary');

  if (titleEl && titleInput) titleEl.textContent = titleInput.value || 'Untitled';
  if (descEl) {
    descEl.textContent = (descInput ? descInput.value : '') || (summaryInput ? summaryInput.value : '') || '';
  }
}

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (c) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[c] || c;
  });
}

loadCsrf();
if (postList) loadPosts();