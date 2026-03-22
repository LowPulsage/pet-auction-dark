# Hellbound — Local Setup Guide

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 20+ | https://nodejs.org |
| pnpm | 9+ | `npm install -g pnpm` |
| PostgreSQL | 16+ | https://www.postgresql.org/download/ |

---

## 1. Download the project

**From Replit:** open the Files panel → three-dot menu → **Download as ZIP**, then unzip it.

Or push to GitHub from Replit and clone it:
```bash
git clone https://github.com/YOUR_USERNAME/hellbound.git
cd hellbound
```

---

## 2. Install dependencies

```bash
pnpm install
```

---

## 3. Create the database

```bash
# Connect to PostgreSQL and create the database
psql -U postgres -c "CREATE DATABASE hellbound;"
```

---

## 4. Restore the database backup

The file `hellbound_db_backup.sql` in the project root contains all current data.

```bash
psql -U postgres hellbound < hellbound_db_backup.sql
```

---

## 5. Configure environment variables

### API Server
```bash
cp artifacts/api-server/.env.example artifacts/api-server/.env
```
Edit `artifacts/api-server/.env`:
```env
PORT=8080
DATABASE_URL=postgresql://postgres:YOUR_PASSWORD@localhost:5432/hellbound
SESSION_SECRET=pick_any_long_random_string_here
```

### Frontend
```bash
cp artifacts/decay-pets/.env.example artifacts/decay-pets/.env
```
Edit `artifacts/decay-pets/.env`:
```env
PORT=5173
BASE_PATH=/
API_PORT=8080
```

---

## 6. Run the database schema migration

```bash
cd lib/db
pnpm run push
cd ../..
```

> Skip this step if you restored the backup — the schema is already in place.

---

## 7. Start the application

Open **two terminal windows**:

**Terminal 1 — API Server:**
```bash
pnpm --filter @workspace/api-server run dev
```
The API will be available at http://localhost:8080/api

**Terminal 2 — Frontend:**
```bash
pnpm --filter @workspace/decay-pets run dev
```
The app will be available at http://localhost:5173

> The Vite dev server automatically proxies all `/api/*` requests to the API server on port 8080, so no additional configuration is needed.

---

## 8. Login as admin

The default admin account (from the backup) is:
- Username: **admin** (or whatever was set in your Replit instance)

> You can promote any user to admin via the API server's admin panel at `/admin` once logged in.

---

## Troubleshooting

**"PORT environment variable is required"**
→ Make sure the `.env` file exists in the correct directory and is filled in.

**"DATABASE_URL must be set"**
→ Check your `artifacts/api-server/.env` has a valid PostgreSQL connection string.

**Frontend shows API errors**
→ Confirm the API server is running on the port specified by `API_PORT` in the frontend `.env`.

**pnpm not found**
→ Run `npm install -g pnpm` first.
