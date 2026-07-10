# Pharos HR

Multi-tenant, white-label HR platform for Pharos and partner businesses.

## What’s in this MVP

- Multi-company tenants with per-org branding (colours, legal/trading names)
- Leave year configurable per company (Pharos: **1 April – 31 March**)
- Roles: employee → manager → senior manager → HR admin → org admin
- Manager hierarchy with team visibility
- Contract templates + pro-rata holiday calculation
- Absence requests (sickness, duvet day, unpaid, parental, annual, TOIL) + approvals
- Demo second tenant (**Northline**) to show white-label

## Architecture

```
pharos-hr/
├── apps/web          Next.js portal (port 3001)
├── apps/mobile       Expo app (scaffold — next)
└── packages/shared   Leave maths, roles, shared types
```

## Quick start

```bash
cd pharos-hr
npm install
npm run db:push
npm run db:seed
npm run dev:web
```

Open http://localhost:3001

### Demo accounts (password `demo1234`)

| Email | Role / tenant |
|-------|----------------|
| admin@pharos.demo | Org admin — Pharos Provisions Ltd t/a Pharos |
| senior@pharos.demo | Senior manager |
| manager@pharos.demo | Manager |
| employee@pharos.demo | Employee |
| hr@pharos.demo | HR admin |
| parttime@pharos.demo | Part-time employee (0.6 FTE) |
| admin@northline.demo | Org admin — Northline (different brand + Jan leave year) |

## Google Cloud

Local development uses SQLite (same approach as fire doors).

The existing GCP project **`fire-doors-502013`** is for fire door inspections. Pharos HR should use a **separate** GCP project when you deploy (Cloud Run + Cloud SQL). Ask to wire that when ready.

## GitHub

- https://github.com/d702u8/Pharos-HR (transfer to a Pharos org later)

## Licence

Proprietary — Pharos
