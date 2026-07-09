# Pharos Fire Door Inspections

Cross-platform fire door inspection software for the Pharos property management system. Supports quarterly inspections under the **Building Safety Act 2022** (England) and **Building Safety (Wales) Act 2023**, with jurisdiction-specific checklists, photo evidence, GPS logging, and renewal reminders.

## Architecture

```
pharos-fire-doors/
├── apps/
│   ├── web/          Next.js desktop/admin portal
│   └── mobile/       Expo React Native onsite app
└── packages/
    └── shared/       Jurisdiction rules, checklists, shared types
```

| Platform | Purpose |
|----------|---------|
| **Web (desktop)** | Admin dashboard, building/door registration, floor plan upload, inspection history, renewal reminders, third-party read access |
| **Mobile** | Onsite inspections via QR scan, RFID/NFC tag, floor plan tap, or manual door ID |

## Features

- **Door identification**: QR code, RFID/NFC tag, floor plan marker, manual reference
- **Jurisdiction handling**: Auto-detect England/Wales from postcode or address; manual override per building
- **Guided inspections**: Step-by-step checklist with expandable guidance and examples
- **Compliance records**: Photos, GPS coordinates, timestamps, inspector identity
- **Role-based access**: Inspector, senior staff, third party (auditor), admin
- **Renewal reminders**: Quarterly schedule with 14-day advance reminders per jurisdiction config

## Quick start

### Prerequisites

- Node.js 20+
- npm 10+

### Install

```bash
cd pharos-fire-doors
npm install
```

### Configure web app

```bash
cp apps/web/.env.example apps/web/.env
```

#### Google Maps API key (optional, for Street View embeds)

Building pages can show Google Street View photos. To enable the official embed:

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a project (or select an existing one)
3. Open **APIs & Services → Library** and enable **Maps Embed API**
4. Open **APIs & Services → Credentials → Create credentials → API key**
5. Copy the key and add it to `apps/web/.env`:

```env
GOOGLE_MAPS_API_KEY="AIzaSy..."
```

6. Restart the web dev server (`npm run dev:web`)

Restrict the key in Google Cloud (recommended): limit it to **Maps Embed API** and your site URL (e.g. `http://localhost:3000/*` for development).

Without a key, Street View still opens via Google Maps in a new tab, and a basic embed fallback is used where possible.

### Initialise database

```bash
npm run db:push
npm run db:seed
```

### Run web (desktop)

```bash
npm run dev:web
```

Open http://localhost:3000

### Run mobile

**Important:** Clicking `http://localhost:8081` in Cursor only opens an empty terminal — it does not start Expo. You must run the start command yourself.

In a **new terminal**:

```powershell
cd C:\Users\Dougl\pharos-fire-doors
.\start-mobile.cmd
```

Or in Cursor: **Terminal → Run Task → Start Mobile (Expo)**

The **QR code** appears in that terminal after Metro starts. You can also open **http://localhost:8081** in your browser — Expo shows the QR code there too.

On a physical device, set `EXPO_PUBLIC_API_URL` in `apps/mobile/.env` to your PC's LAN IP (e.g. `http://192.168.0.7:3000`).

## Demo accounts

Password for all: `demo1234`

| Email | Role |
|-------|------|
| admin@pharos.demo | Administrator |
| inspector@pharos.demo | Inspector (mobile) |
| senior@pharos.demo | Senior staff |
| auditor@pharos.demo | Third party |

## Demo data

- **Riverside House** (London, England) — doors with QR and NFC tags
- **Cardiff Bay Apartments** (Cardiff, Wales) — Welsh jurisdiction checklist

## Jurisdiction differences

| | England | Wales |
|---|---------|-------|
| Legislation | Building Safety Act 2022 | Building Safety (Wales) Act 2023, Renting Homes (Wales) Act 2016 |
| Frequency | Quarterly (3 months) | Quarterly (3 months) |
| Extra checks | Standard fire door checks | + tenant information, bilingual signage |

## API endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/login` | Sign in (returns JWT for mobile) |
| GET | `/api/buildings` | List buildings |
| POST | `/api/buildings` | Create building |
| GET | `/api/doors` | List doors |
| GET | `/api/doors/lookup?qr=` | Lookup by QR/RFID/ref |
| GET | `/api/doors/:id` | Door detail |
| POST | `/api/inspections` | Submit inspection |
| GET | `/api/dashboard` | Stats and reminders |

## Production notes

- Replace SQLite with PostgreSQL (`DATABASE_URL` in `.env`)
- Set a strong `JWT_SECRET`
- Configure cloud storage (S3/Azure) for photos instead of local `uploads/`
- Enable HTTPS and secure cookie settings
- Integrate email/push notifications for renewal reminders

## Licence

Proprietary — Pharos Property Management System
