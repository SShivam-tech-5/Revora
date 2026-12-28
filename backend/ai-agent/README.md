# Revora AI Agent

Intelligent security monitoring agent powered by **Google Gemini 1.5 Flash**.

## Folder Structure

```
backend/ai-agent/
├── config/
│   └── gemini.js                  ← Gemini SDK client setup
├── models/
│   ├── AIAnalysis.js              ← Every analysis result stored here
│   ├── SecurityAlert.js           ← Admin-facing alerts (medium/high risk)
│   ├── ActivityLog.js             ← Full audit trail of AI + admin actions
│   └── UserRiskHistory.js         ← Rolling per-user risk scores
├── agents/
│   ├── messageAnalysisAgent.js    ← Analyses project + DM text messages
│   ├── imageAnalysisAgent.js      ← Analyses uploaded images (Gemini Vision)
│   ├── videoAnalysisAgent.js      ← Extracts frames + analyses videos
│   ├── suspiciousActivityAgent.js ← Detects repeated flag patterns
│   ├── riskAssessmentAgent.js     ← Maintains user risk history
│   ├── adminNotificationAgent.js  ← Creates alerts + emits Socket.io events
│   └── orchestrator.js            ← Central coordinator (entry point)
├── controllers/
│   └── aiAgentController.js       ← REST handlers for admin dashboard
├── routes/
│   └── aiAgentRoutes.js           ← /api/backend/ai-agent/* routes (admin only)
└── README.md
```

## How It Integrates

This folder is required by the backend at:
- `backend/src/app.js`             → mounts /api/ai-agent routes
- `backend/src/socket/index.js`    → hooks message analysis after message:send / dm:send
- `backend/src/controllers/uploadController.js` → hooks upload analysis after Cloudinary upload

## Risk Levels

| Score | Category | Action |
|-------|----------|--------|
| 0–30  | Low      | Logged silently, no alert |
| 31–69 | Medium   | SecurityAlert created, admin notified |
| 70–100| High     | SecurityAlert created, real-time socket toast to admin |

## Environment Variable Required

Add to `backend/.env`:
```
GEMINI_API_KEY=your_key_from_aistudio.google.com
```

> All AI decisions require explicit admin approval.
> The system never automatically bans users or deletes content.
