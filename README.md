# Pharos HR

Multi-tenant, white-label HR platform for Pharos and partner businesses.

## What’s in this MVP

- Multi-company tenants with per-org branding (colours, legal/trading names)
- Leave year configurable per company (Pharos: **1 April – 31 March**)
- Roles: employee → manager → senior manager → payroll → HR admin → org admin
- Manager hierarchy, organogram, personal details, overtime/TOIL, payroll CSV export
- Demo second tenant (**Northline**) to show white-label

## Architecture

```
pharos-hr/
├── apps/web          Next.js portal (port 3001)
├── apps/mobile       Expo app (scaffold — next)
├── packages/shared   Leave maths, roles, shared types
├── docker-compose.yml   Local Postgres 16
└── Dockerfile           Cloud Run image
```

## Local development

Requires **Docker** (Postgres) and Node 20+.

```bash
cd pharos-hr
docker compose up -d
cp apps/web/.env.example apps/web/.env   # if needed
npm install
npm run db:migrate:dev                   # or: npm run db:push
npm run db:seed
npm run dev:web
```

Open http://localhost:3001

Default local env (`apps/web/.env`):

```
DATABASE_URL=postgresql://pharos:pharos@localhost:5432/pharos_hr?schema=public
JWT_SECRET=pharos-hr-dev-secret-change-in-production
```

### Demo accounts (password `demo1234`)

| Email | Role / tenant |
|-------|----------------|
| admin@pharos.demo | Org admin — Pharos |
| payroll@pharos.demo | Payroll |
| senior@pharos.demo | Senior manager |
| manager@pharos.demo | Manager |
| employee@pharos.demo | Employee |
| hr@pharos.demo | HR admin |
| admin@northline.demo | Org admin — Northline |

## Google Cloud (production)

Uses a **dedicated** GCP project (not `fire-doors-502013`):

| Piece | Choice |
|-------|--------|
| Project | `pharos-hr-seraph` |
| Compute | Cloud Run `pharos-hr` (`europe-west2`) |
| Database | Cloud SQL Postgres 16 (`pharos-hr-pg`) |
| Secrets | Secret Manager (`pharos-hr-jwt`, `pharos-hr-database-url`) |
| Photos | Private GCS bucket + `/api/files/...` (auth required) |

### One-time infra

Use the helper script (requires [Google Cloud SDK](https://cloud.google.com/sdk)):

```powershell
cd C:\Users\Dougl\pharos-hr
.\scripts\gcp-setup.ps1
```

Or follow the steps inside that script manually. After Cloud SQL exists, seed once via Cloud SQL Auth Proxy:

```powershell
# Proxy listening on localhost:5433
$env:DATABASE_URL = "postgresql://pharos_app:PASSWORD@127.0.0.1:5433/pharos_hr"
npm run db:migrate
npm run db:seed
```

### Deploy / update

```powershell
.\scripts\gcp-deploy.ps1
```

This builds from source (`gcloud run deploy --source .`), attaches the Cloud SQL instance, and mounts secrets. Do **not** enable `ENABLE_DEV_LOGIN` in production.

### Security notes

- Production refuses to start without a strong `JWT_SECRET` (32+ chars, not a placeholder).
- Cloud SQL is private; Cloud Run connects via the Cloud SQL connector socket.
- Uploads are not public; the app proxies files after session + org checks.
- HTTPS and security headers are enabled on the Cloud Run URL.

## GitHub

- https://github.com/d702u8/Pharos-HR

## Licence

Proprietary — Pharos
