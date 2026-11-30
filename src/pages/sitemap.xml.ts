import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { sortProjects } from '../lib/projects.js';

export const GET: APIRoute = async ({ site }) => {
  const base = site?.toString().replace(/\/$/, '') || 'https://siteconsultantenterprises.co.ke';
  const projects = sortProjects(await getCollection('projects'));

  const staticRoutes = [
    '/',
    '/services/',
    '/projects/',
    '/about/',
    '/compliance/',
    '/contact/',
  ];

  const projectRoutes = projects.map((p) => `/projects/${p.id}/`);
  const allUrls = [...staticRoutes, ...projectRoutes];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allUrls.map((route) => `  <url>\n    <loc>${base}${route}</loc>\n  </url>`).join('\n')}
</urlset>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
};
