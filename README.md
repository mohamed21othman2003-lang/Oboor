# Oboor — عبور

**Bilingual website and custom CMS for Oboor Centers for Care & Rehabilitation**, a network of 45 rehabilitation and day-care centers across Saudi Arabia.

**Live:** [oboor.ido.sa](https://oboor.ido.sa)

موقع مراكز عبور للرعاية والتأهيل. عربي (الافتراضي، RTL) وإنجليزي، مع لوحة تحكم كاملة يدير منها فريق المركز كل محتوى الموقع بدون مبرمج.

![Home page](docs/home.webp)

## Highlights

- **Arabic-first, fully bilingual.** Arabic is the default and renders RTL. English is LTR. Every piece of content has both languages, with a fallback to Arabic when the English is empty.
- **A CMS built for non-technical editors** at `/cms`:
  - Every page is editable section by section, in the same order the page shows it.
  - Each section shows a live preview next to its fields.
  - Images can be cropped and adjusted in the browser.
  - The dashboard includes in-panel analytics.
- **Real data:** 45 branches with region filters, a map, and search that tolerates Arabic spelling variants and works in both languages.
- **Forms with a backend:** admission requests, job applications (CV upload), contact messages, and an assessment questionnaire. All are reviewed from the CMS.
- **Performance and SEO:**
  - PageSpeed scores are about 95 on mobile and 100 on desktop.
  - The hero image is art-directed, so phones download a separate mobile crop.
  - The sitemap (including every CMS page), `robots`, and per-page metadata are generated automatically.

| Branches | CMS section editor |
|---|---|
| ![Branches](docs/branches.webp) | ![CMS](docs/cms.webp) |

## Stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router, Server Components), React 19, TypeScript, Tailwind CSS 4 |
| Backend | Django 5.1, Django REST Framework, Gunicorn |
| Database | PostgreSQL 17 |
| Media | MinIO (S3-compatible) via `django-storages` |
| Infra | Docker Compose and Nginx on a VPS, behind Cloudflare |

## Architecture

```
Browser ──► Cloudflare ──► Nginx ─┬─► Next.js (frontend)  ── server-side fetch ──┐
                                  ├─► /api   ──► Django REST (content + CMS API) ◄┘
                                  └─► /media ──► MinIO bucket
                                                 Django ──► PostgreSQL
```

- Public pages are server-rendered and read content from the Django API.
- Each page keeps built-in default content, so it still renders if the API is unreachable.
- The CMS is a Next.js client app that talks to token-protected endpoints under `/api/cms/`.
- The CMS endpoints use a schema-driven editor, so adding a field means changing the backend only.

## Project structure

```
src/app/            Next.js routes (public pages + /cms)
src/components/     UI components (cms/ = CMS editor components)
src/lib/            data helpers, i18n, server-side fetchers
backend/content/    content models, public API, CMS API, seed commands
backend/submissions/ forms: admission, careers, contact, assessment
deploy/nginx/       Nginx config
docker-compose.yml  postgres + minio + backend + frontend
```

## Running locally

```bash
# 1. Environment
cp .env.example .env.local
cp backend/.env.example backend/.env      # set DATABASE_URL to a PostgreSQL database

# 2. Backend
cd backend
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver                # http://127.0.0.1:8000

# 3. Frontend (second terminal)
npm install
npm run dev                               # http://localhost:3000
```

To run the whole stack with Docker instead:

```bash
docker compose up -d --build
```

## Deployment

The production server runs the same Docker Compose stack. Nginx handles TLS, gzip, and the `/api` and `/media` routing. The deploy steps are documented in [`ENGINEERING_PLAYBOOK.md`](ENGINEERING_PLAYBOOK.md), and daily database and media backups run from [`backup.sh`](backup.sh).
