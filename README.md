# Revora

A full-stack client/project collaboration platform featuring role-based workspaces (**Admin**, **Developer**, and **Client**), real-time project and direct messaging, deliverable feedback workflows, file uploads, and a bundled **Google Gemini–powered AI security monitoring agent** with pre-delivery message gating.

---

## Features

### Role-Based Access & Onboarding
- **Client Self-Registration:** Public signup (`/register`) creates `client` accounts only.
- **Invite-Only Developers:** Developers can only join via time-limited, token-verified invitations sent by admins (`/accept-invite`).
- **Admin Management:** Admins can create additional admins, manage user status, and seed the initial super admin via `npm run seed:admin`.
- **Public User IDs:** Each user receives a public identifier (e.g., `CLT-8F42K91`).
- **Password Reset & Account Reactivation:** Forgot/reset password flow via email; clients with no project activity for `CLIENT_INACTIVITY_DAYS` are automatically deactivated and can request reactivation from the login page using their public ID.

### Project, Task & Deliverable Management
- Projects support **1–12 developers** (developers may belong to multiple projects).
- Project-level authorization prevents users from accessing unrelated projects.
- Tasks belong to a project, can be assigned to project developers, and drive project progress calculation.
- Clients can submit feedback, track resolution, and **approve/reject** deliverables.
- Per-project activity timeline and user notifications with persistent unread delivery on reconnect.

### Real-Time Messaging & Direct Messages (Socket.IO)
- Authenticated Socket.IO rooms for project chat (`project:<id>`), user notifications (`user:<id>`), and admin alerts (`admins`).
- Direct messaging supports **client ↔ admin** and **admin ↔ any user** conversations.
- All project messages and direct messages pass through a **pre-delivery AI gate** (`PROCESSING` → `SAFE` delivered or held for admin review).

### Bundled AI Security Agent (`backend/ai-agent/`)
- Powered by the unified `@google/genai` SDK (default model `gemini-3.6-flash`, with fallback to `gemini-2.5-flash` and `gemini-3.5-flash-lite`; configurable via `GEMINI_MODEL`).
- Multi-modal analysis modules:
  - Text message analysis (project & direct messages)
  - Image analysis (Gemini Vision)
  - Video analysis (frame analysis)
  - Document & audio analysis
- Includes suspicious-activity pattern detection, rolling per-user risk history, redaction & encryption helpers, audit logging (`ActivityLog`), and a scheduled review service.
- **Human-in-the-loop:** Flagged messages/uploads generate `SecurityAlert` records and real-time admin alerts. Admins explicitly approve, reject, or review alerts from the **AI Monitor** dashboard (`/admin/ai-monitor`).

### File Uploads & Email
- Screenshots, videos, documents, and attachments uploaded via Multer to **Cloudinary** (`POST /api/uploads`).
- Transactional emails (developer invites, password resets, notifications) sent via **Nodemailer** (SMTP) with admin SMTP diagnostics and test endpoints.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 8, React Router 7, Tailwind CSS 3, Axios, Socket.IO Client, Lucide Icons, Oxlint |
| **Backend** | Node.js (≥ 20), Express 5, MongoDB & Mongoose 8, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `morgan` |
| **Real-Time** | Socket.IO 4 |
| **AI Agent** | Google Gemini (`@google/genai`) |
| **Storage & Email** | Cloudinary, Multer, Nodemailer |

---

## Project Structure

```text
Revora/
├── backend/
│   ├── ai-agent/              # Gemini security monitoring & pre-delivery gating
│   │   ├── agents/            # Message, image, video, document/audio, risk & orchestrator agents
│   │   ├── config/            # Gemini SDK client & model fallback config
│   │   ├── controllers/       # AI dashboard, alerts, warnings & resubmit handlers
│   │   ├── models/            # AIAnalysis, SecurityAlert, ActivityLog, UserRiskHistory
│   │   ├── routes/            # Mounted at /api/ai-agent
│   │   └── services/          # Crypto, policy, redaction & review scheduler
│   ├── scripts/
│   │   └── seedSuperAdmin.js  # Initial super admin seed script
│   └── src/
│       ├── config/            # DB, env validation, Cloudinary, mail & CORS URLs
│       ├── controllers/       # REST API controllers
│       ├── middleware/        # JWT auth, error handling, Multer upload
│       ├── models/            # Mongoose schemas (User, Project, Task, Feedback, Message, DM, etc.)
│       ├── routes/            # Express route modules
│       ├── services/          # Activity, cleanup job, email templates, invitations, notifications
│       ├── socket/            # Socket.IO server & pre-delivery AI gating hooks
│       ├── utils/             # Helpers (errors, asyncHandler, tokens, publicId, projectAccess)
│       ├── app.js             # Express app & static SPA serving in production
│       └── server.js          # HTTP + Socket.IO entrypoint & graceful shutdown
└── frontend/
    ├── public/                # Static assets, logo & Netlify _redirects
    ├── src/
    │   ├── api/               # Axios client & endpoint helpers
    │   ├── components/        # AppShell, UI primitives, DirectChat, AttachmentField, etc.
    │   ├── context/           # AuthContext, ToastContext
    │   ├── hooks/             # useSocket
    │   └── pages/             # Landing, auth, admin, developer, client & shared views
    ├── vercel.json            # SPA rewrite config for Vercel
    └── vite.config.js
```

---

## Getting Started

### Prerequisites
- **Node.js** `>= 20`
- **MongoDB** (local instance or MongoDB Atlas)
- Optional (recommended for full functionality):
  - **Cloudinary** account (file uploads)
  - **SMTP** credentials (invites, password resets, email notifications)
  - **Google AI Studio API Key** (`GEMINI_API_KEY` for AI security analysis)

### 1. Clone the repository
```bash
git clone https://github.com/SShivam-tech-5/Revora.git
cd Revora
```

### 2. Configure & start the backend
```bash
cd backend
npm install
```

Create `backend/.env` using the [Environment Variables](#environment-variables) section below, then seed the super admin and start the dev server:
```bash
npm run seed:admin
npm run dev
```

The API server listens on `http://localhost:8089` by default. Verify with:
```http
GET http://localhost:8089/api/health
```

### 3. Configure & start the frontend
In a second terminal:
```bash
cd frontend
npm install
```

Optionally create `frontend/.env` if your backend runs on a non-default URL:
```env
VITE_API_URL=http://localhost:8089/api
VITE_SOCKET_URL=http://localhost:8089
```

Start the Vite dev server:
```bash
npm run dev
```

### Available Scripts
- **Backend (`backend/`):** `npm run dev`, `npm start`, `npm run seed:admin`
- **Frontend (`frontend/`):** `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `MONGO_URI` | Yes | MongoDB connection string |
| `JWT_ACCESS_SECRET` | Yes | Secret for signing access tokens |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing refresh tokens |
| `PORT` | No | Server port (default: `8089`) |
| `NODE_ENV` | No | `development` or `production` |
| `SERVE_FRONTEND` | No | Set `true` to serve `frontend/dist` from Express (`false` for split hosting) |
| `CLIENT_URL` | Prod | Primary frontend origin (used for CORS & email links) |
| `CLIENT_URLS` | No | Additional allowed CORS origins |
| `RATE_LIMIT_MAX` | No | Max `/api` requests per 15 min window (default: `300`) |
| `ACCESS_TOKEN_EXPIRES` | No | Access token TTL |
| `REFRESH_TOKEN_EXPIRES` | No | Refresh token TTL |
| `CLIENT_INACTIVITY_DAYS` | No | Days before inactive client accounts auto-deactivate |
| `INVITE_EXPIRES_HOURS` | No | Developer invitation link expiry in hours |
| `PASSWORD_RESET_EXPIRES_MINUTES` | No | Password reset link expiry in minutes |
| `SUPER_ADMIN_NAME` | Seed | Name for `npm run seed:admin` |
| `SUPER_ADMIN_EMAIL` | Seed | Email for `npm run seed:admin` |
| `SUPER_ADMIN_PASSWORD` | Seed | Password for `npm run seed:admin` |
| `CLOUDINARY_CLOUD_NAME` | Uploads | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Uploads | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Uploads | Cloudinary API secret |
| `MAIL_HOST` | Email | SMTP host |
| `MAIL_PORT` | Email | SMTP port |
| `MAIL_SECURE` | Email | SMTP TLS flag |
| `MAIL_USER` | Email | SMTP username |
| `MAIL_PASSWORD` | Email | SMTP password |
| `MAIL_FROM` | Email | Default sender address |
| `GEMINI_API_KEY` | AI Agent | Google AI Studio API key (if omitted, unverified content is held for review) |
| `GEMINI_MODEL` | No | Override Gemini model (default: `gemini-3.6-flash`) |
| `AI_ENCRYPTION_KEY` | AI Agent | Encryption key used by `ai-agent/services/cryptoService.js` |

### Frontend (`frontend/.env`)

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Backend API base URL (e.g. `https://your-backend.com/api`) |
| `VITE_SOCKET_URL` | Socket.IO server URL (e.g. `https://your-backend.com`) |

---

## API Overview

All API routes are mounted under `/api`:

| Prefix | Highlights |
| --- | --- |
| `GET /api/health` | Service status, environment, database state & uptime |
| `/api/auth` | `register`, `login`, `logout`, `refresh`, `me`, `forgot-password`, `reset-password`, `reactivation-request`, public invitation verification/accept |
| `/api/admin` | Dashboard, users, create admins, developer invitations (invite/list/resend/revoke), user status, reactivation requests, SMTP status & test email |
| `/api/developer` | Developer dashboard |
| `/api/client` | Client dashboard |
| `/api/projects` | List, get, create, update, team assignment, recalculate progress, delete |
| `/api/tasks` | List by project, create, update, delete |
| `/api/feedback` | List by project, create, resolve, client approve/reject decision |
| `/api/activities` | Project activity feed |
| `/api/notifications` | List, mark one read, mark all read |
| `/api/uploads` | `POST /api/uploads` (`multipart/form-data`, field `file`) |
| `/api/messages` | List project messages, delete message |
| `/api/dm` | List admins/users/threads, get thread, delete direct message |
| `/api/ai-agent` | User warnings & resubmit (`/my-warnings`, `/messages/:messageId/resubmit`); admin-only dashboard, user violations, alerts & decisions (approve/reject/review), analyses, per-user risk |

### Socket.IO Events
Connect with JWT auth:
```js
io("http://localhost:8089", {
  auth: { token: accessToken }
});
```

Key events:
- `project:join` — Join an authorized project room
- `message:send` / `message:processing` / `message:new` — Project chat with pre-delivery AI gate
- `dm:send` / `dm:processing` — Direct messaging with pre-delivery AI gate
- `notification:new` — Live notifications (including queued offline alerts on reconnect)
- `socket:error` — Validation or authorization errors

---

## Deployment

- **Single-Service Hosting:** Build `frontend/` (`npm run build`) and run `backend/` (`npm start`) with `NODE_ENV=production` and `SERVE_FRONTEND=true`. Express automatically serves `frontend/dist` and handles SPA fallback routing. Health check path: `/api/health`.
- **Split Hosting:**
  - **Backend + AI Agent** (Render, Railway, VPS, etc.): Root `backend/`, start with `npm start`, set `SERVE_FRONTEND=false`, `CLIENT_URL`, and optional `CLIENT_URLS`.
  - **Frontend** (Vercel / Netlify): Root `frontend/`, build `npm run build`, output `dist/`, set `VITE_API_URL` and `VITE_SOCKET_URL`. SPA rewrites are preconfigured via `frontend/vercel.json` and `frontend/public/_redirects`.

> **Security:** Never commit `.env` files or real credentials. Rotate all secrets (`JWT_*`, `AI_ENCRYPTION_KEY`, `MONGO_URI`, `CLOUDINARY_*`, `MAIL_*`, `GEMINI_API_KEY`) for production.

---

## Additional Documentation
- [Backend Notes](./backend/README.md)
- [AI Agent Overview](./backend/ai-agent/README.md)
- [Frontend Template Notes](./frontend/README.md)
