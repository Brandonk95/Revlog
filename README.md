# Revlog

A self-hosted maintenance and upgrade logger for anything with an engine: trucks, dirt bikes, boats, mowers, generators and chainsaws.

Each machine uses its own meter (miles, km or engine hours). Service intervals are "every X units or every Y months, whichever comes first", so a Tacoma and a generator work the same way.

**Stack:** React (Vite) frontend and a [PocketBase](https://pocketbase.io) backend, shipped as **one container**. PocketBase serves the API, the admin UI at `/_/` and the built app.

## Accounts

Anyone who can reach the server can create an account from the sign-in page. Each user has their own garage, and PocketBase API rules (in `pb_migrations/`) make sure people only ever see their own machines, entries, upgrades, schedules and receipts. Receipts are protected files that need a short-lived token to view.

New accounts land on a guided setup (`/welcome`) that walks through adding a first machine: kind, name, meter and reading, photo, and which services to track. It can be skipped, and it's available again from the empty garage.

To stop new sign-ups, open the admin UI at `/_/`, go to Collections → users → API Rules, and set the Create rule to superusers only.

Password-reset emails need SMTP. Set it up in the admin UI under Settings → Mail settings.

## Run with Docker Compose

```bash
cp .env.example .env              # optional: port, time zone, admin login
docker compose up -d --build      # http://<host>:8080
```

- Your data (database and receipts) lives in the `revlog_data` volume. Back it up.
- The admin UI is at `http://<host>:8080/_/`. Either set `PB_ADMIN_EMAIL` and `PB_ADMIN_PASSWORD`, or open the one-time setup link printed by `docker logs revlog`.
- Schema migrations run automatically every time the container starts.

## CasaOS (auto-updates every 5 minutes)

1. Push this repo to GitHub. `.github/workflows/docker.yml` builds `ghcr.io/<you>/revlog:latest` (amd64 and arm64) on every push to `main`.
2. In GitHub, go to your profile → Packages → `revlog` → Package settings and set the visibility to **Public**, so CasaOS can pull the image.
3. In `casaos/docker-compose.yml`, replace `YOUR_GITHUB_USER` with your username in lowercase.
4. In CasaOS, go to App Store → Custom Install → Import, paste the file, then click Install. Optionally set `PB_ADMIN_EMAIL` and `PB_ADMIN_PASSWORD`.

Data is stored in `/DATA/AppData/revlog/pb_data`. The bundled `watchtower` container checks for a new image every 300 seconds and restarts Revlog when it finds one. It is scoped to Revlog only and won't touch your other apps.

Open tabs check `/version.json` every 5 minutes. When a new build is live they show a small **Update ready** card with a Reload button. After an update, signed-in users get a one-time **What's new** card. To write those notes, bump `version` in `package.json` and add an entry to `src/lib/changelog.js`.

## Develop

```bash
docker compose up -d --build    # PocketBase + API on :8080
npm install
npm run dev                     # http://localhost:5173, proxies /api to :8080
```

Use `PB_URL=http://host:port npm run dev` to point the dev server at a different PocketBase.

## Tests

```
npm test
```

Vitest covers the formatting, the "whichever comes first" schedule math, default intervals, and the data layer's side effects (readings, schedules, parts, Done/Undo, photos) against an in-memory stand-in for PocketBase. CI runs them before every image build, so a failing test means nothing gets deployed.

## Backups

PocketBase backs up the database and files every night at 03:00, keeping the last 7. You can change this in the admin UI (`/_/`) under Settings → Backups. The zips are stored in `pb_data/backups` on the same volume as your data (`/DATA/AppData/revlog/pb_data` on CasaOS). Copy them somewhere else now and then, or point backups at S3-compatible storage on that same settings page.

## Layout

| Path | What |
| --- | --- |
| `pb_migrations/` | Collections, fields and per-user API rules |
| `src/lib/store.jsx` | Auth and data layer (`useAuth()`, `useData()`) on the PocketBase SDK |
| `src/lib/status.js` | Interval and status logic (on track / due soon / overdue) |
| `src/lib/files.js` | Receipt and photo upload prep and signed file URLs |
| `src/lib/changelog.js` | "What's new" notes shown after an update |
| `src/pages/` | Sign-in, garage, quick logger, build sheet, machine tabs, receipts, schedules, settings |
| `docker/entrypoint.sh` | Runs migrations, optionally creates the admin, starts PocketBase |
