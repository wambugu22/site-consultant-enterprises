# Site Consultant Enterprises Limited

Official website and admin dashboard for **Site Consultant Enterprises Limited** (Building & Civil Works Contractor, Thika, Kiambu County, Kenya).

## Folder Structure

- `src/` — Astro pages, components, layouts, styles, and site data (`src/data/*.json`)
- `content/projects/` — Project case studies (Markdown)
- `public/` — Static assets (`assets/`, `favicon.ico`, `robots.txt`) and `/admin/` dashboard (`public/admin/index.html`)
- `api/` — Vercel Serverless Functions (`/api/contact`, `/api/admin`)
- `data/enquiries.json` — Quote enquiries store updated by `/api/contact` and managed in `/admin/`

## Upload to GitHub (`wambugu22`)

1. Create a new repository on GitHub (for example `wambugu22/site-consultant-enterprises`).
2. Run these commands in this folder:

```bash
git add .
git commit -m "Initial commit: Site Consultant Enterprises website"
git remote add origin https://github.com/wambugu22/site-consultant-enterprises.git
git push -u origin main
```

## Deploy to Vercel

1. Go to **Vercel → Add New Project → Import** your `wambugu22` repository and click **Deploy**.
2. In **Project Settings → Environment Variables**, add the variables listed in `.env.example`:
   - `ADMIN_PASSWORD`
   - `GITHUB_TOKEN` (Personal Access Token with **Contents: Read & Write** on your repo)
   - `GITHUB_REPO` (e.g. `wambugu22/site-consultant-enterprises`)
   - *(Optional)* `SMTP_USER`, `SMTP_PASS`, `CONTACT_TO_EMAIL` for email notifications on quote requests.
3. Access the admin dashboard at `https://<your-vercel-domain>/admin/`.

## Local Development

```bash
npm install
npm run dev
```
