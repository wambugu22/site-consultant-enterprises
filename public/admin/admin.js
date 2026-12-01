const state = {
  site: {},
  about: {},
  services: { services: [] },
  enquiries: [],
  projects: [],
  enquiryFilter: 'all',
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
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

async function optimizeImageToWebp(file, maxDim = 1280, quality = 0.8) {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = bitmapUrl;
    });
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (!blob) throw new Error('WebP conversion failed in this browser.');

    const dataBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const s = String(reader.result || '');
        resolve(s.includes(',') ? s.split(',')[1] : s);
      };
      reader.onerror = () => reject(new Error('Could not read optimized WebP image.'));
      reader.readAsDataURL(blob);
    });
    const webpName = file.name.replace(/\.[^.]+$/, '') + '.webp';
    const sizeKb = Math.max(1, Math.round(blob.size / 1024));
    return { filename: webpName, dataBase64, sizeKb };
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
  return { path: res.path, sizeKb: optimized.sizeKb };
}

function renderSidebar(activePage) {
  const sidebar = $('admin-sidebar');
  if (!sidebar) return;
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
    <div class="sidebar__top">
      <a class="sidebar__brand" href="/admin/">
        <img src="/assets/logo.webp" alt="Site Consultant Enterprises Limited" />
        <span class="live-pill"><i></i>LIVE</span>
      </a>
      <p class="sidebar__label">Workspace</p>
      <nav class="nav-list" aria-label="Admin sections">
        ${links.map((l) => `
          <a class="nav-link ${l.id === activePage ? 'is-active' : ''}" href="${l.href}">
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
  `;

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
  root.innerHTML = '';
  state.projects.forEach((p) => {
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

function renderProjectEditorPage() {
  const form = $('project-editor');
  if (!form) return;
  const slugParam = new URLSearchParams(location.search).get('slug');
  const project = slugParam ? state.projects.find((p) => p.slug === slugParam) : null;
  const d = project ? project.data : {};

  if ($('editor-heading')) $('editor-heading').textContent = project ? `Edit: ${d.title}` : 'Add New Project';
  $('p-title').value = d.title || '';
  $('p-slug').value = project ? project.slug : '';
  $('p-slug').disabled = Boolean(project);
  $('p-location').value = d.location || '';
  $('p-type').value = d.type || 'warehouse';
  $('p-delivery').value = d.delivery || 'Design and build';
  $('p-scope').value = d.scope || '';
  $('p-timeline').value = d.timeline || '';
  $('p-startYear').value = d.startYear || new Date().getFullYear();
  $('p-value').value = d.value || '';
  $('p-showValue').checked = Boolean(d.showValue);
  $('p-summary').value = d.summary || '';
  $('p-photo').value = d.photo || '';
  if ($('p-photo-preview') && d.photo) {
    $('p-photo-preview').src = photoThumbUrl(d.photo);
    $('p-photo-preview').hidden = false;
  }
  $('p-order').value = d.order || 10;
  $('p-scopeItems').value = Array.isArray(d.scopeItems) ? d.scopeItems.join('\n') : '';
  $('p-body').value = project ? project.body || '' : '';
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

function renderTeamPage() {
  const a = state.about || {};
  if (!$('a-dir-name')) return;
  $('a-dir-name').value = a.director?.name || '';
  $('a-dir-role').value = a.director?.role || '';
  $('a-dir-text').value = a.director?.text || '';

  const teamRoot = $('about-team-list');
  teamRoot.innerHTML = '';
  (a.team || []).forEach((m, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" data-team-preview="${idx}" src="${escapeAttr(m.photo || '/assets/logo.webp')}" alt="${escapeAttr(m.name)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(m.name || 'New Team Member')}</strong>
          <button type="button" class="btn--sm btn--danger" data-remove-team="${idx}">Remove</button>
        </div>
        <div class="grid-2">
          <div class="field"><label>Name</label><input type="text" data-team-name="${idx}" value="${escapeAttr(m.name)}" required /></div>
          <div class="field"><label>Role</label><input type="text" data-team-role="${idx}" value="${escapeAttr(m.role)}" required /></div>
        </div>
        <div class="field">
          <label>Photo Path (auto-optimized to WebP on upload)</label>
          <input type="text" data-team-photo="${idx}" value="${escapeAttr(m.photo)}" />
          <input type="file" accept="image/*" data-team-upload="${idx}" />
        </div>
        <div class="field"><label>Photo Alt Text</label><input type="text" data-team-alt="${idx}" value="${escapeAttr(m.alt || '')}" /></div>
        <div class="field" style="margin-bottom: 0;"><label>Bio (one paragraph per line)</label><textarea data-team-text="${idx}">${escapeHtml((m.text || []).join('\n'))}</textarea></div>
      </div>
    `;
    card.querySelector(`[data-team-upload="${idx}"]`).addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing photo to WebP and uploading...');
        const { path, sizeKb } = await uploadFile(f);
        card.querySelector(`[data-team-photo="${idx}"]`).value = path;
        card.querySelector(`[data-team-preview="${idx}"]`).src = path;
        showBanner(`Optimized to WebP (${sizeKb} KB) and uploaded. Click Save Team to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    card.querySelector(`[data-remove-team="${idx}"]`).addEventListener('click', () => {
      if (!confirm(`Remove ${m.name || 'this team member'}?`)) return;
      syncTeamInputsToState();
      state.about.team.splice(idx, 1);
      renderTeamPage();
    });
    teamRoot.appendChild(card);
  });
}

function syncTeamInputsToState() {
  state.about.director = {
    name: $('a-dir-name').value.trim(),
    role: $('a-dir-role').value.trim(),
    text: $('a-dir-text').value.trim(),
  };
  state.about.team = (state.about.team || []).map((m, idx) => ({
    ...m,
    name: document.querySelector(`[data-team-name="${idx}"]`)?.value.trim() ?? m.name,
    role: document.querySelector(`[data-team-role="${idx}"]`)?.value.trim() ?? m.role,
    photo: document.querySelector(`[data-team-photo="${idx}"]`)?.value.trim() ?? m.photo,
    alt: document.querySelector(`[data-team-alt="${idx}"]`)?.value.trim() ?? m.alt,
    text: (document.querySelector(`[data-team-text="${idx}"]`)?.value ?? '').split('\n').map((s) => s.trim()).filter(Boolean),
  }));
}

function renderPlantPage() {
  const a = state.about || {};
  const galRoot = $('plant-gallery-list');
  const plantRoot = $('about-plant-list');
  if (!galRoot || !plantRoot) return;

  galRoot.innerHTML = '';
  (a.plantGallery || []).forEach((g, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" data-gal-preview="${idx}" src="${escapeAttr(g.src || '/assets/about/plant-excavator.webp')}" alt="${escapeAttr(g.caption)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(g.caption || 'Plant Photo')}</strong>
          <button type="button" class="btn--sm btn--danger" data-remove-gal="${idx}">Remove</button>
        </div>
        <div class="field">
          <label>Photo Path (auto-optimized to WebP on upload)</label>
          <input type="text" data-gal-src="${idx}" value="${escapeAttr(g.src)}" />
          <input type="file" accept="image/*" data-gal-upload="${idx}" />
        </div>
        <div class="grid-2">
          <div class="field" style="margin-bottom: 0;"><label>Caption</label><input type="text" data-gal-cap="${idx}" value="${escapeAttr(g.caption)}" /></div>
          <div class="field" style="margin-bottom: 0;"><label>Alt Text</label><input type="text" data-gal-alt="${idx}" value="${escapeAttr(g.alt)}" /></div>
        </div>
      </div>
    `;
    card.querySelector(`[data-gal-upload="${idx}"]`).addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing plant photo to WebP...');
        const { path, sizeKb } = await uploadFile(f);
        card.querySelector(`[data-gal-src="${idx}"]`).value = path;
        card.querySelector(`[data-gal-preview="${idx}"]`).src = path;
        showBanner(`Optimized to WebP (${sizeKb} KB). Click Save Plant & Equipment to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    card.querySelector(`[data-remove-gal="${idx}"]`).addEventListener('click', () => {
      syncPlantInputsToState();
      state.about.plantGallery.splice(idx, 1);
      renderPlantPage();
    });
    galRoot.appendChild(card);
  });

  plantRoot.innerHTML = '';
  (a.plant || []).forEach((row, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.innerHTML = `
      <div class="grid-2">
        <div class="field" style="margin-bottom: 0;"><label>Category</label><input type="text" data-plant-name="${idx}" value="${escapeAttr(row.name)}" required /></div>
        <div class="field" style="margin-bottom: 0;"><label>Equipment Items</label><input type="text" data-plant-items="${idx}" value="${escapeAttr(row.items)}" required /></div>
      </div>
      <div class="row-actions"><button type="button" class="btn--sm btn--danger" data-remove-plant="${idx}">Remove Category</button></div>
    `;
    card.querySelector(`[data-remove-plant="${idx}"]`).addEventListener('click', () => {
      syncPlantInputsToState();
      state.about.plant.splice(idx, 1);
      renderPlantPage();
    });
    plantRoot.appendChild(card);
  });
}

function syncPlantInputsToState() {
  state.about.plantGallery = (state.about.plantGallery || []).map((g, idx) => ({
    src: document.querySelector(`[data-gal-src="${idx}"]`)?.value.trim() ?? g.src,
    caption: document.querySelector(`[data-gal-cap="${idx}"]`)?.value.trim() ?? g.caption,
    alt: document.querySelector(`[data-gal-alt="${idx}"]`)?.value.trim() ?? g.alt,
  }));
  state.about.plant = (state.about.plant || []).map((row, idx) => ({
    name: document.querySelector(`[data-plant-name="${idx}"]`)?.value.trim() ?? row.name,
    items: document.querySelector(`[data-plant-items="${idx}"]`)?.value.trim() ?? row.items,
  }));
}

function renderServicesPage() {
  const root = $('services-list');
  if (!root) return;
  root.innerHTML = '';
  (state.services?.services || []).forEach((s, idx) => {
    const card = document.createElement('div');
    card.className = 'item-card project-card';
    card.innerHTML = `
      <img class="thumb" data-srv-preview="${idx}" src="${escapeAttr(s.image?.src || '/assets/services/building-construction.webp')}" alt="${escapeAttr(s.title)}" loading="lazy" decoding="async" />
      <div>
        <div class="item-head">
          <strong>${escapeHtml(s.title || 'New Service')}</strong>
          <button type="button" class="btn--sm btn--danger" data-remove-srv="${idx}">Delete Service</button>
        </div>
        <div class="grid-2">
          <div class="field"><label>Title</label><input type="text" data-srv-title="${idx}" value="${escapeAttr(s.title)}" required /></div>
          <div class="field"><label>URL Slug</label><input type="text" data-srv-slug="${idx}" value="${escapeAttr(s.slug)}" required /></div>
          <div class="field"><label>Type Label</label><input type="text" data-srv-type="${idx}" value="${escapeAttr(s.typeLabel || '')}" /></div>
          <div class="field">
            <label>Photo Path (auto-optimized to WebP)</label>
            <input type="text" data-srv-img="${idx}" value="${escapeAttr(s.image?.src || '')}" />
            <input type="file" accept="image/*" data-srv-upload="${idx}" />
          </div>
        </div>
        <div class="field"><label>Summary</label><textarea data-srv-summary="${idx}" required>${escapeHtml(s.summary)}</textarea></div>
        <div class="field" style="margin-bottom: 0;"><label>Deliverables (one per line)</label><textarea data-srv-deliv="${idx}">${escapeHtml((s.deliverables || []).join('\n'))}</textarea></div>
      </div>
    `;
    card.querySelector(`[data-srv-upload="${idx}"]`).addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing service photo to WebP...');
        const { path, sizeKb } = await uploadFile(f);
        card.querySelector(`[data-srv-img="${idx}"]`).value = path;
        card.querySelector(`[data-srv-preview="${idx}"]`).src = path;
        showBanner(`Optimized to WebP (${sizeKb} KB). Click Save Services to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    card.querySelector(`[data-remove-srv="${idx}"]`).addEventListener('click', () => {
      if (!confirm(`Delete service "${s.title || 'this service'}"?`)) return;
      syncServicesInputsToState();
      state.services.services.splice(idx, 1);
      renderServicesPage();
    });
    root.appendChild(card);
  });
}

function syncServicesInputsToState() {
  state.services = {
    services: (state.services?.services || []).map((s, idx) => {
      const title = document.querySelector(`[data-srv-title="${idx}"]`)?.value.trim() ?? s.title;
      const slugVal = document.querySelector(`[data-srv-slug="${idx}"]`)?.value.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const typeLabel = document.querySelector(`[data-srv-type="${idx}"]`)?.value.trim() ?? '';
      return {
        ...s,
        slug: slugVal,
        title,
        type: s.type ?? null,
        typeLabel: typeLabel || null,
        summary: document.querySelector(`[data-srv-summary="${idx}"]`)?.value.trim() ?? s.summary,
        image: {
          alt: s.image?.alt || title,
          src: document.querySelector(`[data-srv-img="${idx}"]`)?.value.trim() ?? s.image?.src,
        },
        deliverables: (document.querySelector(`[data-srv-deliv="${idx}"]`)?.value ?? '').split('\n').map((x) => x.trim()).filter(Boolean),
      };
    }),
  };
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

  if (page === 'project-editor') {
    $('p-photo-upload')?.addEventListener('change', async (ev) => {
      const f = ev.target.files?.[0];
      if (!f) return;
      try {
        showBanner('Optimizing project photo to WebP and uploading...');
        const { path, sizeKb } = await uploadFile(f);
        $('p-photo').value = path;
        if ($('p-photo-preview')) {
          $('p-photo-preview').src = path;
          $('p-photo-preview').hidden = false;
        }
        showBanner(`Optimized to WebP (${sizeKb} KB) and uploaded. Click Save Project to publish.`, 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
    $('project-editor')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const slug = $('p-slug').value.trim();
      const existing = state.projects.find((p) => p.slug === slug);
      const data = {
        ...(existing?.data || {}),
        title: $('p-title').value.trim(),
        location: $('p-location').value.trim(),
        type: $('p-type').value,
        delivery: $('p-delivery').value.trim(),
        scope: $('p-scope').value.trim(),
        timeline: $('p-timeline').value.trim(),
        startYear: Number($('p-startYear').value),
        value: $('p-value').value.trim() || undefined,
        showValue: $('p-showValue').checked,
        summary: $('p-summary').value.trim(),
        photo: $('p-photo').value.trim(),
        order: Number($('p-order').value || 10),
        scopeItems: $('p-scopeItems').value.split('\n').map((s) => s.trim()).filter(Boolean),
        gallery: existing?.data?.gallery || [],
        milestones: existing?.data?.milestones || [],
        services: existing?.data?.services || ['building-construction'],
      };
      try {
        showBanner('Saving project to GitHub...');
        await api('saveProject', { method: 'POST', body: { slug, data, body: $('p-body').value } });
        showBanner('Project saved! Redirecting to Published Projects...', 'ok');
        setTimeout(() => { location.href = '/admin/projects/'; }, 900);
      } catch (err) { showBanner(err.message, 'err'); }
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

  if (page === 'team') {
    $('add-team-btn')?.addEventListener('click', () => {
      syncTeamInputsToState();
      state.about.team = state.about.team || [];
      state.about.team.push({
        name: '',
        role: '',
        photo: '/assets/about/company-site.webp',
        alt: '',
        text: [''],
      });
      renderTeamPage();
    });
    $('about-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncTeamInputsToState();
      try {
        showBanner('Saving team to GitHub...');
        await api('saveAbout', { method: 'POST', body: { about: state.about } });
        showBanner('Team saved to GitHub. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
  }

  if (page === 'plant') {
    $('add-plant-btn')?.addEventListener('click', () => {
      syncPlantInputsToState();
      state.about.plant = state.about.plant || [];
      state.about.plant.push({ name: '', items: '' });
      renderPlantPage();
    });
    $('add-gallery-btn')?.addEventListener('click', () => {
      syncPlantInputsToState();
      state.about.plantGallery = state.about.plantGallery || [];
      state.about.plantGallery.push({ src: '/assets/about/plant-excavator.webp', caption: '', alt: '' });
      renderPlantPage();
    });
    $('plant-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncPlantInputsToState();
      try {
        showBanner('Saving plant & equipment to GitHub...');
        await api('saveAbout', { method: 'POST', body: { about: state.about } });
        showBanner('Plant & equipment saved to GitHub. Vercel will rebuild automatically.', 'ok');
      } catch (err) { showBanner(err.message, 'err'); }
    });
  }

  if (page === 'services') {
    $('add-service-btn')?.addEventListener('click', () => {
      syncServicesInputsToState();
      state.services.services = state.services.services || [];
      state.services.services.push({
        slug: `service-${Date.now().toString().slice(-4)}`,
        title: '',
        type: null,
        typeLabel: '',
        summary: '',
        deliverables: [''],
        image: { src: '/assets/services/building-construction.webp', alt: '' },
      });
      renderServicesPage();
    });
    $('services-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      syncServicesInputsToState();
      try {
        showBanner('Saving services...');
        await api('saveServices', { method: 'POST', body: { services: state.services } });
        updateSidebarCounts();
        showBanner('Services saved to GitHub. Vercel will rebuild automatically.', 'ok');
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
  if (page === 'team') renderTeamPage();
  if (page === 'plant') renderPlantPage();
  if (page === 'services') renderServicesPage();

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
