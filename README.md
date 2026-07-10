# Pharos HR

Multi-tenant HR platform for Pharos and partner businesses. Supports absence management, contract templates with pro-rata holiday, TOIL, mileage claims with site awareness, management hierarchies, and lone working — with web and mobile access.

## Architecture

```
pharos-hr/
├── apps/
│   ├── web/          Next.js admin + employee portal
│   └── mobile/       Expo React Native employee/manager app
└── packages/
    └── shared/       Leave rules, types, policy helpers
```

| Platform | Purpose |
|----------|---------|
| **Web** | HR admin, contracts, approvals, org hierarchy, reporting |
| **Mobile** | Absence/TOIL/mileage claims, site-aware tracking, lone working |

## Planned modules

- Employee records & manager hierarchy
- Contract templates + pro-rata holiday calculation
- Absence types (sickness, duvet day, unpaid, parental, annual)
- TOIL claim → balance → book time off
- Sites, mileage claims, dwell / off-site alerts
- Lone working check-ins and escalation
- Multi-tenant organisations (internal group first, then external customers)

## Quick start

### Prerequisites

- Node.js 20+
- npm 10+

### Install

```bash
cd pharos-hr
npm install
```

### Run web

```bash
npm run dev:web
```

### Run mobile

```bash
npm run dev:mobile
```

## GitHub

- Account: [stevenpurchase-pharos](https://github.com/stevenpurchase-pharos)
- Repository: [Pharos-HR](https://github.com/stevenpurchase-pharos/Pharos-HR)
- Related: [Pharos](https://github.com/stevenpurchase-pharos/Pharos) (fire door inspections)

## Licence

Proprietary — Pharos
