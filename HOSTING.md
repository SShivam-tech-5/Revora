# Hosting Guide for Revora

Revora consists of two main deployable folders (with the AI agent bundled inside `backend/`):
- `frontend/` — React + Vite SPA (`React Router`, `Axios`, `Socket.IO client`)
- `backend/` — Express 5 + Socket.IO + Mongoose API server + `backend/ai-agent/` security & invitation modules

> **Note:** Because `ai-agent/` now lives inside `backend/ai-agent/`, the `backend/` folder is completely self-contained for split hosting, while the root `package.json` and `Dockerfile` support unified single-service hosting.

---

## 1. Pre-Deploy Security Checklist

1. **Verify `.gitignore` before pushing to Git:** `.env` files (`backend/.env`, `frontend/.env`) and `node_modules/` are ignored via `.gitignore`. Never commit real credentials.
2. **Rotate production secrets:** Use fresh production values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `AI_ENCRYPTION_KEY`, `SUPER_ADMIN_PASSWORD`, `MONGO_URI` (MongoDB Atlas), `CLOUDINARY_*`, `MAIL_*`, and `GEMINI_API_KEY`.
3. **Database:** Provision a MongoDB Atlas cluster and allow network access from your hosting provider.

---

## 2. Option A — Single-Service Hosting (Recommended)

Deploy `frontend`, `backend`, and `ai-agent` together on one URL (e.g., Render, Railway, Fly.io, or a VPS with Docker). Express automatically serves `frontend/dist` when `NODE_ENV=production` and `SERVE_FRONTEND=true`.

### Render (Blueprint or Web Service)
A [`render.yaml`](./render.yaml) blueprint is included at the repository root:
- **Root Directory:** `.` (repository root)
- **Build Command:** `npm run build:all`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment Variables:** Copy keys from [`backend/.env.example`](./backend/.env.example) and set `CLIENT_URL=https://<your-service>.onrender.com`.

### Docker
A multi-stage [`Dockerfile`](./Dockerfile) and [`.dockerignore`](./.dockerignore) are included at the repository root:
```bash
docker build -t revora .
docker run -p 8089:8089 --env-file backend/.env revora
```

---

## 3. Option B — Split Hosting (Vercel/Netlify Frontend + Node Backend)

### Backend + AI Agent (Render / Railway / VPS)
- **Root Directory:** `backend` (or `.` using `npm run install:backend` / `npm start`)
- **Build Command:** `npm install` (when Root Directory is `backend`)
- **Start Command:** `npm start`
- **Environment Variables:** Set everything in [`backend/.env.example`](./backend/.env.example), with:
  - `SERVE_FRONTEND=false`
  - `CLIENT_URL=https://your-frontend-domain.com`
  - Optional `CLIENT_URLS=https://your-preview-*.vercel.app`

### Frontend (Vercel / Netlify)
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Routing:** Already configured via [`frontend/vercel.json`](./frontend/vercel.json) and [`frontend/public/_redirects`](./frontend/public/_redirects).
- **Environment Variables:**
  - `VITE_API_URL=https://your-backend-domain.com/api`
  - `VITE_SOCKET_URL=https://your-backend-domain.com`

---

## 4. Seed the Initial Super Admin

Once the production database is reachable and `SUPER_ADMIN_NAME`, `SUPER_ADMIN_EMAIL`, and `SUPER_ADMIN_PASSWORD` are set in your host's environment:
```bash
npm run seed:admin
```
