import {
  verifyPassword,
  createSessionToken,
  verifySession,
  setSessionCookie,
  clearSessionCookie,
} from './_lib/auth.js';
import {
  getFile,
  listDir,
  putFile,
  deleteFile,
  isGitHubConfigured,
} from './_lib/github.js';

async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return req.body ? JSON.parse(req.body) : {};
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

// Lightweight YAML frontmatter parser/serializer for content/projects/*.md
function parseProjectMd(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: {}, body: raw };
  const fm = match[1];
  const body = match[2].trim();
  const data = {};

  const lines = fm.split(/\r?\n/);
  let i = 0;

  function unquote(v) {
    const s = v.trim();
    if (s.startsWith('[') && s.endsWith(']')) {
      const inner = s.slice(1, -1).trim();
      if (!inner) return [];
      return inner.split(',').map((part) => unquote(part));
    }
    if ((s.startsWith("'") && s.endsWith("'")) || (s.startsWith('"') && s.endsWith('"'))) {
      return s.slice(1, -1).replace(/''/g, "'").replace(/\\"/g, '"');
    }
    if (s === 'true') return true;
    if (s === 'false') return false;
    if (/^-?\d+$/.test(s)) return Number(s);
    return s;
  }

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) { i++; continue; }
    const [, key, rest] = kv;
    if (rest.trim() !== '') {
      data[key] = unquote(rest);
      i++;
      continue;
    }

    // List block
    const items = [];
    i++;
    while (i < lines.length && (/^\s+-/.test(lines[i]) || /^\s{4,}/.test(lines[i]))) {
      const cur = lines[i];
      const objStart = cur.match(/^\s+-\s+([A-Za-z0-9_]+):\s*(.*)$/);
      if (objStart) {
        const obj = { [objStart[1]]: unquote(objStart[2]) };
        i++;
        while (i < lines.length && /^\s{4,}[A-Za-z0-9_]+:/.test(lines[i])) {
          const sub = lines[i].match(/^\s+([A-Za-z0-9_]+):\s*(.*)$/);
          if (sub) obj[sub[1]] = unquote(sub[2]);
          i++;
        }
        items.push(obj);
      } else {
        const scalar = cur.match(/^\s+-\s*(.*)$/);
        if (scalar) items.push(unquote(scalar[1]));
        i++;
      }
    }
    data[key] = items;
  }
  return { data, body };
}

function yamlStr(v) {
  return `'${String(v ?? '').replace(/'/g, "''")}'`;
}

function serializeProjectMd(data, body = '') {
  const lines = ['---'];
  lines.push(`title: ${yamlStr(data.title)}`);
  lines.push(`location: ${yamlStr(data.location)}`);
  lines.push(`type: ${yamlStr(data.type || 'warehouse')}`);
  lines.push(`delivery: ${yamlStr(data.delivery)}`);
  lines.push(`scope: ${yamlStr(data.scope)}`);
  lines.push(`summary: ${yamlStr(data.summary)}`);
  if (data.client) lines.push(`client: ${yamlStr(data.client)}`);
  lines.push(`timeline: ${yamlStr(data.timeline)}`);
  lines.push(`startYear: ${Number(data.startYear || new Date().getFullYear())}`);
  if (data.endYear) lines.push(`endYear: ${Number(data.endYear)}`);
  if (data.value) lines.push(`value: ${yamlStr(data.value)}`);
  lines.push(`showValue: ${Boolean(data.showValue)}`);
  lines.push(`photo: ${yamlStr(data.photo)}`);

  const gallery = Array.isArray(data.gallery) ? data.gallery.filter((g) => g && g.src) : [];
  if (gallery.length) {
    lines.push('gallery:');
    for (const g of gallery) {
      lines.push(`  - src: ${yamlStr(g.src)}`);
      lines.push(`    caption: ${yamlStr(g.caption || '')}`);
    }
  } else {
    lines.push('gallery: []');
  }

  const milestones = Array.isArray(data.milestones) ? data.milestones.filter((m) => m && (m.period || m.detail)) : [];
  if (milestones.length) {
    lines.push('milestones:');
    for (const m of milestones) {
      lines.push(`  - period: ${yamlStr(m.period || '')}`);
      lines.push(`    detail: ${yamlStr(m.detail || '')}`);
    }
  } else {
    lines.push('milestones: []');
  }

  const services = Array.isArray(data.services) ? data.services.filter(Boolean) : [];
  if (services.length) {
    lines.push('services:');
    for (const s of services) {
      lines.push(`  - ${yamlStr(s)}`);
    }
  } else {
    lines.push('services: []');
  }

  const scopeItems = Array.isArray(data.scopeItems) ? data.scopeItems.filter(Boolean) : [];
  if (scopeItems.length) {
    lines.push('scopeItems:');
    for (const item of scopeItems) {
      lines.push(`  - ${yamlStr(item)}`);
    }
  } else {
    lines.push('scopeItems: []');
  }

  lines.push(`order: ${Number(data.order || 10)}`);
  lines.push('---');
  if (body && body.trim()) {
    lines.push('');
    lines.push(body.trim());
  }
  lines.push('');
  return lines.join('\n');
}

export default async function handler(req, res) {
  const action = String(req.query?.action || '');

  try {
    if (action === 'session') {
      return res.status(200).json({
        authenticated: verifySession(req),
        passwordConfigured: Boolean(process.env.ADMIN_PASSWORD),
        githubConfigured: isGitHubConfigured(),
        smtpConfigured: Boolean(process.env.SMTP_USER && process.env.SMTP_PASS),
      });
    }

    if (action === 'login' && req.method === 'POST') {
      const { password } = await readJson(req);
      if (!process.env.ADMIN_PASSWORD) {
        return res.status(500).json({ error: 'ADMIN_PASSWORD is not set in Vercel environment variables.' });
      }
      if (!verifyPassword(password)) {
        return res.status(401).json({ error: 'Incorrect password.' });
      }
      const token = createSessionToken();
      setSessionCookie(req, res, token);
      return res.status(200).json({ ok: true });
    }

    if (action === 'logout' && req.method === 'POST') {
      clearSessionCookie(res);
      return res.status(200).json({ ok: true });
    }

    if (!verifySession(req)) {
      return res.status(401).json({ error: 'Unauthorized. Please sign in.' });
    }

    if (!isGitHubConfigured()) {
      return res.status(500).json({ error: 'GITHUB_TOKEN and GITHUB_REPO must be set in Vercel environment variables.' });
    }

    if (action === 'load' && req.method === 'GET') {
      const [siteFile, aboutFile, servicesFile, enquiriesFile, projectEntries] = await Promise.all([
        getFile('src/data/site.json'),
        getFile('src/data/about.json'),
        getFile('src/data/services.json'),
        getFile('data/enquiries.json'),
        listDir('content/projects'),
      ]);

      const mdFiles = projectEntries.filter((f) => f.name.endsWith('.md'));
      const projects = await Promise.all(
        mdFiles.map(async (f) => {
          const file = await getFile(f.path);
          const parsed = parseProjectMd(file.content);
          return {
            slug: f.name.replace(/\.md$/, ''),
            sha: file.sha,
            data: parsed.data,
            body: parsed.body,
          };
        })
      );

      projects.sort((a, b) => Number(a.data.order || 99) - Number(b.data.order || 99));

      return res.status(200).json({
        site: siteFile ? JSON.parse(siteFile.content) : {},
        about: aboutFile ? JSON.parse(aboutFile.content) : {},
        services: servicesFile ? JSON.parse(servicesFile.content) : { services: [] },
        enquiries: enquiriesFile ? JSON.parse(enquiriesFile.content) : [],
        projects,
      });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const body = await readJson(req);

    if (action === 'saveSite') {
      const existing = await getFile('src/data/site.json');
      await putFile(
        'src/data/site.json',
        JSON.stringify(body.site, null, 2) + '\n',
        'Admin: update contact details and compliance statement',
        existing?.sha
      );
      return res.status(200).json({ ok: true });
    }

    if (action === 'saveAbout') {
      const existing = await getFile('src/data/about.json');
      await putFile(
        'src/data/about.json',
        JSON.stringify(body.about, null, 2) + '\n',
        'Admin: update team, director and plant details',
        existing?.sha
      );
      return res.status(200).json({ ok: true });
    }

    if (action === 'saveServices') {
      const existing = await getFile('src/data/services.json');
      await putFile(
        'src/data/services.json',
        JSON.stringify(body.services, null, 2) + '\n',
        'Admin: update services content',
        existing?.sha
      );
      return res.status(200).json({ ok: true });
    }

    if (action === 'saveProject') {
      const rawSlug = String(body.slug || body.data?.title || '');
      const slug = rawSlug
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '');
      if (!slug) return res.status(400).json({ error: 'Project title or URL slug is required.' });

      const filePath = `content/projects/${slug}.md`;
      const existing = await getFile(filePath);
      const md = serializeProjectMd(body.data || {}, body.body || '');
      await putFile(filePath, md, `Admin: save project ${slug}`, existing?.sha);
      return res.status(200).json({ ok: true, slug });
    }

    if (action === 'deleteProject') {
      const slug = String(body.slug || '').replace(/[^a-z0-9-]/gi, '');
      const filePath = `content/projects/${slug}.md`;
      const existing = await getFile(filePath);
      if (!existing) return res.status(404).json({ error: 'Project not found.' });
      await deleteFile(filePath, `Admin: delete project ${slug}`, existing.sha);
      return res.status(200).json({ ok: true });
    }

    if (action === 'uploadImage') {
      const cleanB64 = String(body.dataBase64 || '')
        .replace(/^data:[^;]+;base64,/, '')
        .replace(/\s+/g, '');
      if (!cleanB64) {
        return res.status(400).json({ error: 'No image data received. Please select a valid image file.' });
      }
      const base = String(body.filename || 'photo.webp')
        .toLowerCase()
        .replace(/\.[^.]+$/, '')
        .replace(/[^a-z0-9-]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'photo';
      const ext = /\.jpe?g$/i.test(String(body.filename || '')) ? 'jpg' : 'webp';
      const filename = `${Date.now()}-${base}.${ext}`;
      const filePath = `public/assets/uploads/${filename}`;
      await putFile(filePath, cleanB64, `Admin: upload ${filename}`, undefined, true);
      return res.status(200).json({ ok: true, path: `/assets/uploads/${filename}` });
    }

    if (action === 'updateEnquiry') {
      const existing = await getFile('data/enquiries.json');
      let list = existing ? JSON.parse(existing.content || '[]') : [];
      if (body.delete) {
        list = list.filter((e) => e.id !== body.id);
      } else {
        list = list.map((e) => (e.id === body.id ? { ...e, status: body.status } : e));
      }
      await putFile(
        'data/enquiries.json',
        JSON.stringify(list, null, 2) + '\n',
        'Admin: update quote enquiry status',
        existing?.sha
      );
      return res.status(200).json({ ok: true, enquiries: list });
    }

    return res.status(400).json({ error: 'Unknown admin action.' });
  } catch (err) {
    console.error('Admin API error:', err);
    return res.status(500).json({ error: err.message || 'Server error.' });
  }
}
