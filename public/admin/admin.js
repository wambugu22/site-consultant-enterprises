const state = {
  site: {},
  about: {},
  services: { services: [] },
  enquiries: [],
  projects: [],
  enquiryFilter: 'all',
  projectFilter: 'all',
};

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(s) { return escapeHtml(s); }

function photoThumbUrl(photo) {
  if (!photo) return '/assets/services/building-construction.webp';
  if (photo.startsWith('/') || photo.startsWith('http')) return photo;
  return `/assets/projects/${photo}-1280.webp`;
}

function showBanner(msg, type = 'info') {
  const appHidden = $('app-view')?.hidden;
  const target = appHidden ? $('login-banner') : $('status-banner');
  if (!target) return;
  target.textContent = msg;
  target.className = 'notice' + (type === 'ok' ? ' notice--ok' : type === 'err' ? ' notice--err' : '');
  target.hidden = false;
}

function hideBanners() {
  if ($('login-banner')) $('login-banner').hidden = true;
  if ($('status-banner')) $('status-banner').hidden = true;
}

async function api(action, opts = {}) {
  const res = await fetch(`/api/admin?action=${encodeURIComponent(action)}`, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch { data = { error: text.slice(0, 180) }; }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

async function optimizeImageToWebp(file, maxDim = 1280, quality = 0.78) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('Please choose a valid image file (JPG, PNG, or WebP).');
  }
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode this image. Try a standard JPG, PNG, or WebP file.'));
      el.src = bitmapUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    let mime = 'image/webp';
    let blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (!blob || blob.type !== 'image/webp') {
      mime = 'image/jpeg';
      blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.82));
    }
    if (!blob) throw new Error('Image compression failed in this browser.');

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Could not read optimized image.'));
      reader.readAsDataURL(blob);
    });
    const dataBase64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const ext = mime === 'image/webp' ? '.webp' : '.jpg';
    const cleanBase = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9-]+/g, '-').replace(/^-|-$/g, '') || 'photo';
    const sizeKb = Math.max(1, Math.round(blob.size / 1024));
    return { filename: cleanBase + ext, dataBase64, dataUrl, sizeKb };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

async function uploadFile(file) {
  const optimized = await optimizeImageToWebp(file);
  const res = await api('uploadImage', {
    method: 'POST',
    body: { filename: optimized.filename, dataBase64: optimized.dataBase64 },
  });
  return { path: res.path, sizeKb: optimized.sizeKb, previewUrl: optimized.dataUrl };
}

function renderSidebar(activePage) {
  const sidebar = $('admin-sidebar');
  if (!sidebar) return;
  const activeNav = activePage === 'team-editor' ? 'team'
    : activePage === 'service-editor' ? 'services'
    : activePage === 'plant-editor' ? 'plant'
    : activePage;

  const links = [
    { id: 'overview', href: '/admin/', label: 'Overview', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z"/></svg>' },
    { id: 'enquiries', href: '/admin/enquiries/', label: 'Quote Enquiries', countId: 'count-enquiries', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z"/></svg>' },
    { id: 'projects', href: '/admin/projects/', label: 'Published Projects', countId: 'count-projects', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2 12h3v8h6v-6h2v6h6v-8h3L12 3z"/></svg>' },
    { id: 'project-editor', href: '/admin/projects/new/', label: 'Add Project', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>' },
    { id: 'team', href: '/admin/team/', label: 'Team', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5z"/></svg>' },
    { id: 'plant', href: '/admin/plant/', label: 'Plant & Equipment', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M20 8h-3V4H3c-1.1 0-2 .9-2 2v11h2c0 1.66 1.34 3 3 3s3-1.34 3-3h6c0 1.66 1.34 3 3 3s3-1.34 3-3h2v-5l-3-4zM6 18.5c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm13.5-9 1.96 2.5H17V9.5h2.5zm-1.5 9c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z"/></svg>' },
    { id: 'services', href: '/admin/services/', label: 'Services', countId: 'count-services', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4z"/></svg>' },
    { id: 'contact', href: '/admin/contact/', label: 'Contact & NCA', icon: '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>' },
  ];

  sidebar.innerHTML = `
    <div class="sidebar__bar">
      <a class="sidebar__brand" href="/admin/">
        <img src="/assets/logo.webp" alt="Site Consultant Enterprises Limited" />
        <span class="live-pill"><i></i>LIVE</span>
      </a>
      <button id="menu-toggle" class="menu-toggle" type="button" aria-expanded="false" aria-controls="admin-drawer">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z"/></svg>
        <span>Menu</span>
      </button>
    </div>
    <div id="admin-drawer" class="sidebar__drawer">
      <div class="sidebar__top">
        <p class="sidebar__label">Workspace</p>
        <nav class="nav-list" aria-label="Admin sections">
          ${links.map((l) => `
            <a class="nav-link ${l.id === activeNav ? 'is-active' : ''}" href="${l.href}">
              <span class="nav-link__left">${l.icon}<span>${l.label}</span></span>
              ${l.countId ? `<span id="${l.countId}" class="nav-link__count">0</span>` : ''}
            </a>
          `).join('')}
        </nav>
      </div>
      <div class="sidebar__foot">
        <a class="btn btn--ghost btn--sm" href="/" target="_blank" rel="noopener">View Live Site</a>
        <button id="logout-btn" class="btn btn--ghost btn--sm" type="button">Sign out</button>
      </div>
    </div>
  `;

  $('menu-toggle')?.addEventListener('click', () => {
    const open = sidebar.classList.toggle('is-open');
    $('menu-toggle').setAttribute('aria-expanded', String(open));
  });

  $('logout-btn')?.addEventListener('click', async () => {
    await api('logout', { method: 'POST' });
    location.href = '/admin/';
  });
}

function updateSidebarCounts() {
  const newCount = state.enquiries.filter((e) => (e.status || 'new') === 'new').length;
  if ($('count-enquiries')) $('count-enquiries').textContent = String(newCount);
  if ($('count-projects')) $('count-projects').textContent = String(state.projects.length);
  if ($('count-services')) $('count-services').textContent = String((state.services?.services || []).length);
}

function animateNumber(el, target) {
  if (!el) return;
  const end = Number(target) || 0;
  const start = Number(el.textContent) || 0;
  if (start === end) { el.textContent = String(end); return; }
  const t0 = performance.now();
  function step(now) {
    const p = Math.min(1, (now - t0) / 450);
    el.textContent = String(Math.round(start + (end - start) * p));
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function renderOverview() {
  const newCount = state.enquiries.filter((e) => (e.status || 'new') === 'new').length;
  animateNumber($('kpi-new'), newCount);
  animateNumber($('kpi-projects'), state.projects.length);
  animateNumber($('kpi-services'), (state.services?.services || []).length);
  animateNumber($('kpi-team'), (state.about?.team || []).length);

  const cats = [
    { key: 'warehouse', label: 'Warehouse', color: 'linear-gradient(180deg, #0a84ff, #1f6fd1)' },
    { key: 'residential', label: 'Residential', color: 'linear-gradient(180deg, #f2b705, #d97706)' },
    { key: 'renovation', label: 'Renovation', color: 'linear-gradient(180deg, #0e1b3d, #1e3a8a)' },
    { key: 'civil-works', label: 'Civil Works', color: 'linear-gradient(180deg, #10b981, #059669)' },
    { key: 'fabrication', label: 'Fabrication', color: 'linear-gradient(180deg, #e89205, #b45309)' },
  ];
  const counts = cats.map((c) => state.projects.filter((p) => p.data?.type === c.key).length);
  const max = Math.max(1, ...counts);
  const barRoot = $('projects-bar-chart');
  if (barRoot) {
    barRoot.innerHTML = cats.map((c, idx) => {
      const val = counts[idx];
      const pct = Math.max(val > 0 ? 18 : 6, Math.round((val / max) * 100));
      return `
        <div class="bar-col">
          <span class="bar-val">${val}</span>
          <div class="bar-track"><div class="bar-fill" style="height: ${pct}%; background: ${c.color};"></div></div>
          <span class="bar-lbl">${c.label}</span>
        </div>
      `;
    }).join('');
  }

  const contactedC = state.enquiries.filter((e) => e.status === 'contacted').length;
  const archivedC = state.enquiries.filter((e) => e.status === 'archived').length;
  const total = newCount + contactedC + archivedC;
  const slices = [
    { label: 'New', count: newCount, color: '#f2b705' },
    { label: 'Contacted', count: contactedC, color: '#10b981' },
    { label: 'Archived', count: archivedC, color: '#0a84ff' },
  ];
  const svg = $('enquiries-donut');
  if (svg) {
    svg.innerHTML = `<circle cx="21" cy="21" r="15.915" fill="transparent" stroke="#e2e8f0" stroke-width="5.5"></circle>`;
    let offset = 25;
    if (total > 0) {
      slices.forEach((s) => {
        if (!s.count) return;
        const pct = (s.count / total) * 100;
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        c.setAttribute('cx', '21'); c.setAttribute('cy', '21'); c.setAttribute('r', '15.915');
        c.setAttribute('fill', 'transparent'); c.setAttribute('stroke', s.color); c.setAttribute('stroke-width', '5.5');
        c.setAttribute('stroke-dasharray', `${pct} ${100 - pct}`); c.setAttribute('stroke-dashoffset', String(offset));
        svg.appendChild(c);
        offset -= pct;
      });
    }
    const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txt.setAttribute('x', '21'); txt.setAttribute('y', '22.5'); txt.setAttribute('text-anchor', 'middle');
    txt.setAttribute('font-family', 'Outfit, sans-serif'); txt.setAttribute('font-size', '7.5'); txt.setAttribute('font-weight', '800'); txt.setAttribute('fill', '#0e1b3d');
    txt.textContent = String(total);
    svg.appendChild(txt);
  }
  const legend = $('enquiries-legend');
  if (legend) {
    legend.innerHTML = slices.map((s) => `
      <div class="legend-item">
        <span class="legend-left"><i class="legend-dot" style="background: ${s.color};"></i>${s.label}</span>
        <strong>${s.count}</strong>
      </div>
    `).join('');
  }

  const recentRoot = $('recent-enquiries');
  if (recentRoot) {
    const recent = state.enquiries.slice(0, 3);
    if (!recent.length) {
      recentRoot.innerHTML = '<p style="color: var(--steel); margin: 0;">No quote enquiries recorded yet.</p>';
    } else {
      recentRoot.innerHTML = recent.map((e) => `
        <div class="item-card">
          <div class="item-head">
            <strong>${escapeHtml(e.name)}</strong>
            <span class="badge ${e.status === 'new' ? 'badge--new' : 'badge--contacted'}">${escapeHtml(e.status || 'new')}</span>
          </div>
          <div class="meta-row">
            <span>${escapeHtml(e.service)} &middot; ${escapeHtml(e.location)}</span>
            <a href="tel:${escapeAttr(e.phone)}">${escapeHtml(e.phone)}</a>
          </div>
        </div>
      `).join('');
    }
  }
}

function renderEnquiriesPage() {
  const root = $('enquiries-list');
  if (!root) return;
  const filtered = state.enquiryFilter === 'all'
    ? state.enquiries
    : state.enquiries.filter((e) => (e.status || 'new') === state.enquiryFilter);

  root.innerHTML = '';
  if (!filtered.length) {
    root.innerHTML = '<p style="color: var(--steel); margin: 0;">No quote enquiries match this filter.</p>';
    return;
  }
  filtered.forEach((e) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    const date = e.createdAt ? new Date(e.createdAt).toLocaleString() : '';
    const status = e.status || 'new';
    const badgeClass = status === 'new' ? 'badge--new' : status === 'contacted' ? 'badge--contacted' : '';
    card.innerHTML = `
      <div class="item-head">
        <strong>${escapeHtml(e.name)}${e.company ? ` &mdash; ${escapeHtml(e.company)}` : ''}</strong>
        <span class="badge ${badgeClass}">${escapeHtml(status)}</span>
      </div>
      <div class="meta-row">
        <span><strong>Service:</strong> ${escapeHtml(e.service)}</span>
        <span><strong>Location:</strong> ${escapeHtml(e.location)}</span>
        <span><strong>Timeline:</strong> ${escapeHtml(e.timeline)}</span>
        ${e.budget ? `<span><strong>Budget:</strong> ${escapeHtml(e.budget)}</span>` : ''}
      </div>
      <div class="meta-row">
        <span><strong>Phone:</strong> <a href="tel:${escapeAttr(e.phone)}">${escapeHtml(e.phone)}</a></span>
        ${e.email ? `<span><strong>Email:</strong> <a href="mailto:${escapeAttr(e.email)}">${escapeHtml(e.email)}</a></span>` : ''}
      </div>
      <p style="margin: 0.4rem 0 0.5rem;">${escapeHtml(e.description)}</p>
      <small style="color: var(--steel);">Submitted: ${escapeHtml(date)}${e.attachmentName ? ` &middot; Attachment: ${escapeHtml(e.attachmentName)}` : ''}</small>
      <div class="row-actions">
        <button type="button" class="btn--sm" data-status="contacted" data-id="${escapeAttr(e.id)}">Mark Contacted</button>
        <button type="button" class="btn--sm" data-status="archived" data-id="${escapeAttr(e.id)}">Archive</button>
        <button type="button" class="btn--sm btn--danger" data-del="${escapeAttr(e.id)}">Delete</button>
      </div>
    `;
    card.querySelectorAll('[data-status]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const res = await api('updateEnquiry', { method: 'POST', body: { id: btn.dataset.id, status: btn.dataset.status } });
          state.enquiries = res.enquiries;
          updateSidebarCounts();
          renderEnquiriesPage();
          showBanner('Enquiry status updated.', 'ok');
        } catch (err) { showBanner(err.message, 'err'); }
      });
    });
    card.querySelector('[data-del]').addEventListener('click', async (ev) => {
      if (!confirm('Delete this enquiry?')) return;
      try {
        const res = await api('updateEnquiry', { method: 'POST', body: { id: ev.target.dataset.del, delete: true } });
        state.enquiries = res.enquiries;
        updateSidebarCounts();
        renderEnquiriesPage();
        showBanner('Enquiry deleted.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    root.appendChild(card);
  });
}

function renderProjectsListPage() {
  const root = $('projects-list');
  if (!root) return;
  const filtered = state.projectFilter === 'all'
    ? state.projects
    : state.projects.filter((p) => p.data?.type === state.projectFilter);

  root.innerHTML = '';
  if (!filtered.length) {
    root.innerHTML = '<p style="color: var(--steel); margin: 0;">No projects in this category yet.</p>';
    return;
  }
  filtered.forEach((p) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" src="${escapeAttr(photoThumbUrl(p.data.photo))}" alt="${escapeAttr(p.data.title || p.slug)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(p.data.title || p.slug)}</strong>
          <span class="badge">${escapeHtml(p.data.timeline || '')}</span>
        </div>
        <div class="meta-row">
          <span>${escapeHtml(p.data.location || '')}</span>
          <span>&middot;</span>
          <span>${escapeHtml(p.data.delivery || '')}</span>
          <span>&middot;</span>
          <span>Show value: <strong>${p.data.showValue ? 'Yes' : 'No'}</strong></span>
        </div>
        <div class="row-actions">
          <a class="btn btn--sm btn--sky" href="/admin/projects/new/?slug=${encodeURIComponent(p.slug)}">Edit Project</a>
          <a class="btn btn--sm" href="/projects/${escapeAttr(p.slug)}/" target="_blank" rel="noopener">Preview</a>
          <button type="button" class="btn--sm btn--danger" data-delete="${escapeAttr(p.slug)}">Delete</button>
        </div>
      </div>
    `;
    card.querySelector('[data-delete]').addEventListener('click', async () => {
      if (!confirm(`Delete project "${p.data.title}"?`)) return;
      try {
        await api('deleteProject', { method: 'POST', body: { slug: p.slug } });
        state.projects = state.projects.filter((x) => x.slug !== p.slug);
        updateSidebarCounts();
        renderProjectsListPage();
        showBanner('Project deleted. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    root.appendChild(card);
  });
}

let projGalleryDraft = [];
let projMilestonesDraft = [];
let slugManuallyEdited = false;

function toSlug(text) {
  return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function renderProjGalleryDraft() {
  const root = $('p-gallery-list');
  if (!root) return;
  root.innerHTML = '';
  projGalleryDraft.forEach((g, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" data-pg-preview="${idx}" src="${escapeAttr(g.src || '/assets/services/building-construction.webp')}" alt="Gallery preview" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>Gallery Photo ${idx + 1}</strong>
          <button type="button" class="btn--sm btn--danger" data-pg-del="${idx}">Remove</button>
        </div>
        <div class="field">
          <label>Photo (upload auto-converts to WebP)</label>
          <input type="file" accept="image/*" data-pg-upload="${idx}" />
          <input type="text" data-pg-src="${idx}" value="${escapeAttr(g.src || '')}" placeholder="/assets/uploads/..." />
        </div>
        <div class="field" style="margin-bottom: 0;">
          <label>Caption</label>
          <input type="text" data-pg-cap="${idx}" value="${escapeAttr(g.caption || '')}" placeholder="Describe this stage or view" />
        </div>
      </div>
    `;
    card.querySelector(`[data-pg-src="${idx}"]`).addEventListener('input', (ev) => {
      projGalleryDraft[idx].src = ev.target.value.trim();
      card.querySelector(`[data-pg-preview="${idx}"]`).src = photoThumbUrl(projGalleryDraft[idx].src);
    });
    card.querySelector(`[data-pg-cap="${idx}"]`).addEventListener('input', (ev) => {
      projGalleryDraft[idx].caption = ev.target.value;
    });
    card.querySelector(`[data-pg-upload="${idx}"]`).addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing gallery photo to WebP...');
        const { path, sizeKb, previewUrl } = await uploadFile(f);
        projGalleryDraft[idx].src = path;
        card.querySelector(`[data-pg-src="${idx}"]`).value = path;
        card.querySelector(`[data-pg-preview="${idx}"]`).src = previewUrl;
        showBanner(`Gallery photo optimized to WebP (${sizeKb} KB).`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    card.querySelector(`[data-pg-del="${idx}"]`).addEventListener('click', () => {
      projGalleryDraft.splice(idx, 1);
      renderProjGalleryDraft();
    });
    root.appendChild(card);
  });
}

function renderProjMilestonesDraft() {
  const root = $('p-milestones-list');
  if (!root) return;
  root.innerHTML = '';
  projMilestonesDraft.forEach((m, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="grid-2">
        <div class="field" style="margin-bottom: 0;"><label>Period / Stage</label><input type="text" data-pm-period="${idx}" value="${escapeAttr(m.period || '')}" placeholder="e.g. Q1 2025 or Structural phase" /></div>
        <div class="field" style="margin-bottom: 0;"><label>Detail</label><input type="text" data-pm-detail="${idx}" value="${escapeAttr(m.detail || '')}" placeholder="What was completed" /></div>
      </div>
      <div class="row-actions"><button type="button" class="btn--sm btn--danger" data-pm-del="${idx}">Remove Milestone</button></div>
    `;
    card.querySelector(`[data-pm-period="${idx}"]`).addEventListener('input', (ev) => { projMilestonesDraft[idx].period = ev.target.value; });
    card.querySelector(`[data-pm-detail="${idx}"]`).addEventListener('input', (ev) => { projMilestonesDraft[idx].detail = ev.target.value; });
    card.querySelector(`[data-pm-del="${idx}"]`).addEventListener('click', () => {
      projMilestonesDraft.splice(idx, 1);
      renderProjMilestonesDraft();
    });
    root.appendChild(card);
  });
}

function renderProjectEditorPage() {
  const form = $('project-editor');
  if (!form) return;
  const slugParam = new URLSearchParams(location.search).get('slug');
  const project = slugParam ? state.projects.find((p) => p.slug === slugParam) : null;
  const d = project ? project.data : {};
  slugManuallyEdited = Boolean(project);

  if ($('editor-heading')) $('editor-heading').textContent = project ? `Edit: ${d.title}` : 'Add New Project';
  $('p-title').value = d.title || '';
  $('p-slug').value = project ? project.slug : '';
  $('p-slug').disabled = Boolean(project);
  $('p-location').value = d.location || '';
  $('p-type').value = d.type || 'warehouse';
  $('p-delivery').value = d.delivery || 'Prime contractor';
  if ($('p-client')) $('p-client').value = d.client || '';
  $('p-scope').value = d.scope || '';
  $('p-timeline').value = d.timeline || '';
  $('p-startYear').value = d.startYear || new Date().getFullYear();
  if ($('p-endYear')) $('p-endYear').value = d.endYear || '';
  $('p-value').value = d.value || '';
  $('p-showValue').checked = Boolean(d.showValue);
  $('p-summary').value = d.summary || '';
  const leadPhoto = d.photo || '/assets/services/building-construction.webp';
  $('p-photo').value = d.photo || '';
  if ($('p-photo-preview')) {
    $('p-photo-preview').src = photoThumbUrl(leadPhoto);
  }
  $('p-order').value = d.order ?? (state.projects.length + 1);
  $('p-scopeItems').value = Array.isArray(d.scopeItems) ? d.scopeItems.join('\n') : '';
  $('p-body').value = project ? project.body || '' : '';

  const checksRoot = $('p-services-checks');
  if (checksRoot) {
    const selected = Array.isArray(d.services) ? d.services : ['building-construction'];
    const allServices = (state.services?.services || []).length
      ? state.services.services
      : [
          { slug: 'building-construction', title: 'Building construction' },
          { slug: 'warehouses-industrial', title: 'Warehouses and industrial' },
          { slug: 'fabrication', title: 'Steel and metal fabrication' },
          { slug: 'design-and-build', title: 'Design and build' },
          { slug: 'renovation-refurbishment', title: 'Renovation and refurbishment' },
          { slug: 'external-works', title: 'External works' },
          { slug: 'site-supervision', title: 'Site supervision' },
        ];
    checksRoot.innerHTML = allServices.map((s) => `
      <label style="display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 500; cursor: pointer;">
        <input type="checkbox" name="p-service" value="${escapeAttr(s.slug)}" ${selected.includes(s.slug) ? 'checked' : ''} style="width: auto;" />
        <span>${escapeHtml(s.title)}</span>
      </label>
    `).join('');
  }

  projGalleryDraft = Array.isArray(d.gallery) ? d.gallery.map((g) => ({ ...g })) : [];
  projMilestonesDraft = Array.isArray(d.milestones) ? d.milestones.map((m) => ({ ...m })) : [];
  renderProjGalleryDraft();
  renderProjMilestonesDraft();
}

function renderContactPage() {
  const s = state.site || {};
  if (!$('s-name')) return;
  $('s-name').value = s.name || '';
  $('s-phone').value = s.phone || '';
  $('s-wa').value = s.whatsappNumber || '';
  $('s-email').value = s.email || '';
  $('s-postal').value = s.postal || '';
  $('s-maxUploadMb').value = s.maxUploadMb || 7;
  $('s-address').value = Array.isArray(s.addressLines) ? s.addressLines.join('\n') : '';
  $('s-compliance').value = s.complianceStatement || '';
}

function renderTeamListPage() {
  const a = state.about || {};
  const dirRoot = $('director-summary');
  const teamRoot = $('about-team-list');
  if (!dirRoot || !teamRoot) return;

  dirRoot.innerHTML = `
    <div class="item-card">
      <div class="item-head">
        <strong>${escapeHtml(a.director?.name || '')}</strong>
        <span class="badge">${escapeHtml(a.director?.role || 'Director')}</span>
      </div>
      <p style="margin: 0.25rem 0 0.75rem; color: var(--steel);">${escapeHtml(a.director?.text || '')}</p>
      <a class="btn btn--sm btn--sky" href="/admin/team/edit/?kind=director">Edit Director</a>
    </div>
  `;

  teamRoot.innerHTML = '';
  (a.team || []).forEach((m, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" src="${escapeAttr(m.photo || '/assets/logo.webp')}" alt="${escapeAttr(m.name)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(m.name)}</strong>
          <span class="badge">${escapeHtml(m.role)}</span>
        </div>
        <p style="margin: 0.25rem 0 0; color: var(--steel); font-size: 0.92rem;">${escapeHtml((m.text || [])[0] || '')}</p>
        <div class="row-actions">
          <a class="btn btn--sm btn--sky" href="/admin/team/edit/?kind=member&index=${idx}">Edit Member</a>
          <button type="button" class="btn--sm btn--danger" data-remove-team="${idx}">Delete</button>
        </div>
      </div>
    `;
    card.querySelector(`[data-remove-team="${idx}"]`).addEventListener('click', async () => {
      if (!confirm(`Delete team member "${m.name}"?`)) return;
      try {
        const nextAbout = { ...state.about, team: (state.about.team || []).filter((_, i) => i !== idx) };
        showBanner('Removing team member...');
        await api('saveAbout', { method: 'POST', body: { about: nextAbout } });
        state.about = nextAbout;
        renderTeamListPage();
        showBanner('Team member removed. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    teamRoot.appendChild(card);
  });
}

function renderTeamEditorPage() {
  const params = new URLSearchParams(location.search);
  const kind = params.get('kind') || 'member';
  const idxParam = params.get('index');
  const isDirector = kind === 'director';

  if (isDirector) {
    const d = state.about?.director || {};
    if ($('team-editor-heading')) $('team-editor-heading').textContent = 'Edit Director';
    $('dir-fields').hidden = false;
    $('member-fields').hidden = true;
    $('d-name').value = d.name || '';
    $('d-role').value = d.role || '';
    $('d-text').value = d.text || '';
    return;
  }

  $('dir-fields').hidden = true;
  $('member-fields').hidden = false;
  const idx = idxParam !== null ? Number(idxParam) : -1;
  const m = idx >= 0 ? (state.about?.team || [])[idx] : null;
  if ($('team-editor-heading')) $('team-editor-heading').textContent = m ? `Edit: ${m.name}` : 'Add New Team Member';
  $('m-name').value = m?.name || '';
  $('m-role').value = m?.role || '';
  $('m-photo').value = m?.photo || '/assets/about/company-site.webp';
  $('m-alt').value = m?.alt || '';
  $('m-text').value = Array.isArray(m?.text) ? m.text.join('\n') : '';
  if ($('m-photo-preview')) {
    $('m-photo-preview').src = m?.photo || '/assets/about/company-site.webp';
  }
}

function renderPlantListPage() {
  const a = state.about || {};
  const galRoot = $('plant-gallery-list');
  const plantRoot = $('about-plant-list');
  if (!galRoot || !plantRoot) return;

  galRoot.innerHTML = '';
  (a.plantGallery || []).forEach((g, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" src="${escapeAttr(g.src || '/assets/about/plant-excavator.webp')}" alt="${escapeAttr(g.caption)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(g.caption || 'Plant Photo')}</strong>
        </div>
        <p style="margin: 0.25rem 0 0; color: var(--steel); font-size: 0.9rem;">${escapeHtml(g.alt || '')}</p>
        <div class="row-actions">
          <a class="btn btn--sm btn--sky" href="/admin/plant/edit/?kind=gallery&index=${idx}">Edit Photo</a>
          <button type="button" class="btn--sm btn--danger" data-remove-gal="${idx}">Delete</button>
        </div>
      </div>
    `;
    card.querySelector(`[data-remove-gal="${idx}"]`).addEventListener('click', async () => {
      if (!confirm('Delete this plant photo?')) return;
      try {
        const nextAbout = { ...state.about, plantGallery: (state.about.plantGallery || []).filter((_, i) => i !== idx) };
        await api('saveAbout', { method: 'POST', body: { about: nextAbout } });
        state.about = nextAbout;
        renderPlantListPage();
        showBanner('Plant photo deleted. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    galRoot.appendChild(card);
  });

  plantRoot.innerHTML = '';
  (a.plant || []).forEach((row, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="item-head">
        <strong>${escapeHtml(row.name)}</strong>
      </div>
      <p style="margin: 0.25rem 0 0; color: var(--steel);">${escapeHtml(row.items)}</p>
      <div class="row-actions">
        <a class="btn btn--sm btn--sky" href="/admin/plant/edit/?kind=item&index=${idx}">Edit Category</a>
        <button type="button" class="btn--sm btn--danger" data-remove-plant="${idx}">Delete</button>
      </div>
    `;
    card.querySelector(`[data-remove-plant="${idx}"]`).addEventListener('click', async () => {
      if (!confirm(`Delete plant category "${row.name}"?`)) return;
      try {
        const nextAbout = { ...state.about, plant: (state.about.plant || []).filter((_, i) => i !== idx) };
        await api('saveAbout', { method: 'POST', body: { about: nextAbout } });
        state.about = nextAbout;
        renderPlantListPage();
        showBanner('Plant category deleted. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    plantRoot.appendChild(card);
  });
}

function renderPlantEditorPage() {
  const params = new URLSearchParams(location.search);
  const kind = params.get('kind') || 'item';
  const idxParam = params.get('index');
  const idx = idxParam !== null ? Number(idxParam) : -1;

  if (kind === 'gallery') {
    $('gal-fields').hidden = false;
    $('plant-fields').hidden = true;
    const g = idx >= 0 ? (state.about?.plantGallery || [])[idx] : null;
    $('plant-editor-heading').textContent = g ? `Edit Photo: ${g.caption}` : 'Add Plant Gallery Photo';
    $('g-src').value = g?.src || '/assets/about/plant-excavator.webp';
    $('g-caption').value = g?.caption || '';
    $('g-alt').value = g?.alt || '';
    $('g-preview').src = g?.src || '/assets/about/plant-excavator.webp';
  } else {
    $('gal-fields').hidden = true;
    $('plant-fields').hidden = false;
    const row = idx >= 0 ? (state.about?.plant || [])[idx] : null;
    $('plant-editor-heading').textContent = row ? `Edit Category: ${row.name}` : 'Add Plant Category';
    $('pl-name').value = row?.name || '';
    $('pl-items').value = row?.items || '';
  }
}

function renderServicesListPage() {
  const root = $('services-list');
  if (!root) return;
  root.innerHTML = '';
  (state.services?.services || []).forEach((s, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" src="${escapeAttr(s.image?.src || '/assets/services/building-construction.webp')}" alt="${escapeAttr(s.title)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(s.title)}</strong>
          ${s.typeLabel ? `<span class="badge">${escapeHtml(s.typeLabel)}</span>` : ''}
        </div>
        <p style="margin: 0.25rem 0 0; color: var(--steel); font-size: 0.92rem;">${escapeHtml(s.summary)}</p>
        <div class="row-actions">
          <a class="btn btn--sm btn--sky" href="/admin/services/edit/?index=${idx}">Edit Service</a>
          <a class="btn btn--sm" href="/services#${escapeAttr(s.slug)}" target="_blank" rel="noopener">Preview</a>
          <button type="button" class="btn--sm btn--danger" data-remove-srv="${idx}">Delete</button>
        </div>
      </div>
    `;
    card.querySelector(`[data-remove-srv="${idx}"]`).addEventListener('click', async () => {
      if (!confirm(`Delete service "${s.title}"?`)) return;
      try {
        const nextServices = { services: (state.services?.services || []).filter((_, i) => i !== idx) };
        showBanner('Deleting service...');
        await api('saveServices', { method: 'POST', body: { services: nextServices } });
        state.services = nextServices;
        updateSidebarCounts();
        renderServicesListPage();
        showBanner('Service deleted. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    root.appendChild(card);
  });
}

function renderServiceEditorPage() {
  const idxParam = new URLSearchParams(location.search).get('index');
  const idx = idxParam !== null ? Number(idxParam) : -1;
  const s = idx >= 0 ? (state.services?.services || [])[idx] : null;
  if ($('srv-editor-heading')) $('srv-editor-heading').textContent = s ? `Edit: ${s.title}` : 'Add New Service';
  $('sv-title').value = s?.title || '';
  $('sv-slug').value = s?.slug || '';
  $('sv-type').value = s?.typeLabel || '';
  $('sv-summary').value = s?.summary || '';
  $('sv-img').value = s?.image?.src || '/assets/services/building-construction.webp';
  $('sv-alt').value = s?.image?.alt || '';
  $('sv-deliv').value = Array.isArray(s?.deliverables) ? s.deliverables.join('\n') : '';
  if ($('sv-preview')) $('sv-preview').src = s?.image?.src || '/assets/services/building-construction.webp';
}

function bindPageEvents(page) {
  $('refresh-btn')?.addEventListener('click', () => loadAndRender(page).catch((err) => showBanner(err.message, 'err')));

  if (page === 'enquiries') {
    document.querySelectorAll('[data-enq-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-enq-filter]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        state.enquiryFilter = btn.dataset.enqFilter;
        renderEnquiriesPage();
      });
    });
  }

  if (page === 'projects') {
    document.querySelectorAll('[data-proj-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-proj-filter]').forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        state.projectFilter = btn.dataset.projFilter;
        renderProjectsListPage();
      });
    });
  }

  if (page === 'project-editor') {
    $('p-title')?.addEventListener('input', () => {
      if (!slugManuallyEdited && !$('p-slug').disabled) {
        $('p-slug').value = toSlug($('p-title').value);
      }
    });
    $('p-slug')?.addEventListener('input', () => {
      slugManuallyEdited = Boolean($('p-slug').value.trim());
    });
    $('p-photo')?.addEventListener('input', () => {
      if ($('p-photo-preview')) {
        $('p-photo-preview').src = photoThumbUrl($('p-photo').value.trim());
      }
    });
    $('p-photo-upload')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing project photo to WebP and uploading...');
        const { path, sizeKb, previewUrl } = await uploadFile(f);
        $('p-photo').value = path;
        if ($('p-photo-preview')) $('p-photo-preview').src = previewUrl;
        showBanner(`Optimized to WebP (${sizeKb} KB) and uploaded. Click Save & Publish Project.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    $('add-proj-gallery-btn')?.addEventListener('click', () => {
      projGalleryDraft.push({ src: '/assets/services/building-construction.webp', caption: '' });
      renderProjGalleryDraft();
    });
    $('add-proj-milestone-btn')?.addEventListener('click', () => {
      projMilestonesDraft.push({ period: '', detail: '' });
      renderProjMilestonesDraft();
    });
    $('project-editor')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = $('save-project-btn');
      const title = $('p-title').value.trim();
      const slug = toSlug($('p-slug').value.trim() || title);
      if (!slug) {
        showBanner('Please enter a project title.', 'err');
        return;
      }
      const existing = state.projects.find((p) => p.slug === slug);
      const checkedServices = Array.from(document.querySelectorAll('input[name="p-service"]:checked')).map((el) => el.value);
      const endYearRaw = $('p-endYear')?.value.trim();
      const data = {
        ...(existing?.data || {}),
        title,
        location: $('p-location').value.trim(),
        type: $('p-type').value,
        delivery: $('p-delivery').value.trim(),
        client: $('p-client')?.value.trim() || undefined,
        scope: $('p-scope').value.trim(),
        timeline: $('p-timeline').value.trim(),
        startYear: Number($('p-startYear').value || new Date().getFullYear()),
        endYear: endYearRaw ? Number(endYearRaw) : undefined,
        value: $('p-value').value.trim() || undefined,
        showValue: $('p-showValue').checked,
        summary: $('p-summary').value.trim(),
        photo: $('p-photo').value.trim() || '/assets/services/building-construction.webp',
        order: Number($('p-order').value || 10),
        scopeItems: $('p-scopeItems').value.split('\n').map((s) => s.trim()).filter(Boolean),
        gallery: projGalleryDraft.filter((g) => g.src && g.src.trim()),
        milestones: projMilestonesDraft.filter((m) => (m.period && m.period.trim()) || (m.detail && m.detail.trim())),
        services: checkedServices.length ? checkedServices : ['building-construction'],
      };
      try {
        if (saveBtn) saveBtn.disabled = true;
        showBanner('Saving project to GitHub...');
        await api('saveProject', { method: 'POST', body: { slug, data, body: $('p-body').value } });
        showBanner('Project saved to GitHub! Vercel will publish it shortly. Redirecting...', 'ok');
        setTimeout(() => { location.href = '/admin/projects/'; }, 900);
      } catch (err) {
        showBanner(err.message, 'err');
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  }

  if (page === 'contact') {
    $('settings-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const site = {
        ...state.site,
        name: $('s-name').value.trim(),
        phone: $('s-phone').value.trim(),
        whatsappNumber: $('s-wa').value.trim(),
        email: $('s-email').value.trim(),
        postal: $('s-postal').value.trim(),
        maxUploadMb: Number($('s-maxUploadMb').value || 7),
        addressLines: $('s-address').value.split('\n').map((s) => s.trim()).filter(Boolean),
        complianceStatement: $('s-compliance').value.trim(),
      };
      try {
        showBanner('Saving contact & compliance settings...');
        await api('saveSite', { method: 'POST', body: { site } });
        state.site = site;
        showBanner('Contact & compliance updated on GitHub. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
  }

  if (page === 'team-editor') {
    $('m-photo-upload')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing photo to WebP...');
        const { path, sizeKb, previewUrl } = await uploadFile(f);
        $('m-photo').value = path;
        $('m-photo-preview').src = previewUrl;
        showBanner(`Optimized to WebP (${sizeKb} KB). Click Save to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    $('team-editor-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const params = new URLSearchParams(location.search);
      const kind = params.get('kind') || 'member';
      const idxParam = params.get('index');
      const nextAbout = { ...state.about };

      if (kind === 'director') {
        nextAbout.director = {
          name: $('d-name').value.trim(),
          role: $('d-role').value.trim(),
          text: $('d-text').value.trim(),
        };
      } else {
        const entry = {
          name: $('m-name').value.trim(),
          role: $('m-role').value.trim(),
          photo: $('m-photo').value.trim(),
          alt: $('m-alt').value.trim() || $('m-name').value.trim(),
          text: $('m-text').value.split('\n').map((s) => s.trim()).filter(Boolean),
        };
        const list = [...(nextAbout.team || [])];
        if (idxParam !== null && Number(idxParam) >= 0) list[Number(idxParam)] = entry;
        else list.push(entry);
        nextAbout.team = list;
      }

      try {
        showBanner('Saving team to GitHub...');
        await api('saveAbout', { method: 'POST', body: { about: nextAbout } });
        showBanner('Saved! Redirecting...', 'ok');
        setTimeout(() => { location.href = '/admin/team/'; }, 800);
      } catch (err) { showBanner(err.message, 'err'); }
    });
  }

  if (page === 'plant-editor') {
    $('g-upload')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing plant photo to WebP...');
        const { path, sizeKb, previewUrl } = await uploadFile(f);
        $('g-src').value = path;
        $('g-preview').src = previewUrl;
        showBanner(`Optimized to WebP (${sizeKb} KB). Click Save to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    $('plant-editor-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const params = new URLSearchParams(location.search);
      const kind = params.get('kind') || 'item';
      const idxParam = params.get('index');
      const nextAbout = { ...state.about };

      if (kind === 'gallery') {
        const entry = {
          src: $('g-src').value.trim(),
          caption: $('g-caption').value.trim(),
          alt: $('g-alt').value.trim() || $('g-caption').value.trim(),
        };
        const list = [...(nextAbout.plantGallery || [])];
        if (idxParam !== null && Number(idxParam) >= 0) list[Number(idxParam)] = entry;
        else list.push(entry);
        nextAbout.plantGallery = list;
      } else {
        const entry = { name: $('pl-name').value.trim(), items: $('pl-items').value.trim() };
        const list = [...(nextAbout.plant || [])];
        if (idxParam !== null && Number(idxParam) >= 0) list[Number(idxParam)] = entry;
        else list.push(entry);
        nextAbout.plant = list;
      }

      try {
        showBanner('Saving plant & equipment to GitHub...');
        await api('saveAbout', { method: 'POST', body: { about: nextAbout } });
        showBanner('Saved! Redirecting...', 'ok');
        setTimeout(() => { location.href = '/admin/plant/'; }, 800);
      } catch (err) { showBanner(err.message, 'err'); }
    });
  }

  if (page === 'service-editor') {
    $('sv-upload')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing service photo to WebP...');
        const { path, sizeKb, previewUrl } = await uploadFile(f);
        $('sv-img').value = path;
        $('sv-preview').src = previewUrl;
        showBanner(`Optimized to WebP (${sizeKb} KB). Click Save to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    $('service-editor-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const idxParam = new URLSearchParams(location.search).get('index');
      const title = $('sv-title').value.trim();
      const slug = ($('sv-slug').value.trim() || title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const typeLabel = $('sv-type').value.trim();
      const existingList = [...(state.services?.services || [])];
      const existing = idxParam !== null && Number(idxParam) >= 0 ? existingList[Number(idxParam)] : null;

      const entry = {
        ...(existing || {}),
        slug,
        title,
        type: existing?.type ?? null,
        typeLabel: typeLabel || null,
        summary: $('sv-summary').value.trim(),
        deliverables: $('sv-deliv').value.split('\n').map((s) => s.trim()).filter(Boolean),
        image: {
          src: $('sv-img').value.trim(),
          alt: $('sv-alt').value.trim() || title,
        },
      };

      if (existing) existingList[Number(idxParam)] = entry;
      else existingList.push(entry);

      try {
        showBanner('Saving service to GitHub...');
        await api('saveServices', { method: 'POST', body: { services: { services: existingList } } });
        showBanner('Service saved! Redirecting...', 'ok');
        setTimeout(() => { location.href = '/admin/services/'; }, 800);
      } catch (err) { showBanner(err.message, 'err'); }
    });
  }
}

async function loadAndRender(page) {
  showBanner('Syncing site content from GitHub...');
  const data = await api('load');
  state.site = data.site;
  state.about = data.about;
  state.services = data.services;
  state.enquiries = data.enquiries || [];
  state.projects = data.projects || [];
  updateSidebarCounts();

  if (page === 'overview') renderOverview();
  if (page === 'enquiries') renderEnquiriesPage();
  if (page === 'projects') renderProjectsListPage();
  if (page === 'project-editor') renderProjectEditorPage();
  if (page === 'contact') renderContactPage();
  if (page === 'team') renderTeamListPage();
  if (page === 'team-editor') renderTeamEditorPage();
  if (page === 'plant') renderPlantListPage();
  if (page === 'plant-editor') renderPlantEditorPage();
  if (page === 'services') renderServicesListPage();
  if (page === 'service-editor') renderServiceEditorPage();

  hideBanners();
}

export async function initAdminPage(page) {
  renderSidebar(page);
  bindPageEvents(page);

  $('login-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      $('login-btn').disabled = true;
      await api('login', { method: 'POST', body: { password: $('admin-password').value } });
      $('admin-password').value = '';
      hideBanners();
      await initAdminPage(page);
    } catch (err) {
      showBanner(err.message, 'err');
    } finally {
      $('login-btn').disabled = false;
    }
  });

  try {
    const sess = await api('session');
    if (!sess.authenticated) {
      $('login-view').hidden = false;
      $('app-view').hidden = true;
      if (!sess.passwordConfigured) {
        showBanner('Setup note: Add ADMIN_PASSWORD, GITHUB_TOKEN, and GITHUB_REPO in Vercel Environment Variables.', 'info');
      }
      return;
    }
    $('login-view').hidden = true;
    $('app-view').hidden = false;
    await loadAndRender(page);
  } catch (err) {
    $('login-view').hidden = false;
    if (!String(err.message || '').includes('(404)')) {
      showBanner(err.message, 'err');
    }
  }
}
