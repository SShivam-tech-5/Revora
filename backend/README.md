# DevFlow Backend

Complete MVC backend for a client/project collaboration portal.

## Business rules

- Anyone can register only as a `client`.
- Developer accounts can only be invited/created by an admin.
- Admins can create other admins.
- Initial super admin is created by `npm run seed:admin`.
- Each user has a public ID such as `CLT-8F42K91`.
- A project must have 1–12 developers.
- Only developers can be project team members.
- Developers can be members of multiple projects.
- Tasks belong to a project and can be assigned to project developers.
- Clients can comment/submit feedback and approve/reject deliverables.
- Client accounts with no project activity for `CLIENT_INACTIVITY_DAYS` are automatically deactivated.
- Inactive clients cannot log in until an admin reactivates them.
- An inactive client can submit a reactivation request using their public user ID from the login page.
- Admin, developer and client have separate dashboard APIs.
- Project-level authorization prevents users from accessing unrelated projects.
- Socket.io provides project chat and live notifications.
- Cloudinary is used for screenshots/videos/files.

## Setup

```bash
npm install
cp .env.example .env
```

Fill `.env`, then:

```bash
npm run seed:admin
npm run dev
```

Health check:

`GET http://localhost:8089/api/health`

## Auth

Public:

- `POST /api/auth/register` — client only
- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `POST /api/auth/reactivation-request`

Authenticated:

- `POST /api/auth/logout`
- `GET /api/auth/me`

Send access token:

```http
Authorization: Bearer ACCESS_TOKEN
```

## Admin

- `GET /api/admin/dashboard`
- `GET /api/admin/users`
- `POST /api/admin/admins`
- `POST /api/admin/developers/invite`
- `POST /api/admin/invitations/:token/accept`
- `PATCH /api/admin/users/:id/status`
- `GET /api/admin/reactivation-requests`
- `PATCH /api/admin/reactivation-requests/:id/approve`
- `PATCH /api/admin/reactivation-requests/:id/reject`

## Developer

- `GET /api/developer/dashboard`

## Client

- `GET /api/client/dashboard`

## Projects

- `GET /api/projects`
- `GET /api/projects/:id`
- `POST /api/projects`
- `PATCH /api/projects/:id`
- `PATCH /api/projects/:id/team`
- `POST /api/projects/:id/recalculate-progress`

## Tasks

- `GET /api/tasks/project/:projectId`
- `POST /api/tasks`
- `PATCH /api/tasks/:id`
- `DELETE /api/tasks/:id`

## Feedback

- `GET /api/feedback/project/:projectId`
- `POST /api/feedback`
- `PATCH /api/feedback/:id/resolve`
- `PATCH /api/feedback/:id/decision`

## Activity / notifications

- `GET /api/activities/project/:projectId`
- `GET /api/notifications`
- `PATCH /api/notifications/:id/read`
- `PATCH /api/notifications/read-all`

## Uploads

`POST /api/uploads` as `multipart/form-data`, field name `file`.

## Messages

- `GET /api/messages/project/:projectId`

Socket connection:

```js
io("http://localhost:8089", {
  auth: { token: accessToken }
});
```

Events:

- `project:join`
- `message:send`
- `message:new`
- `notification:new`

## Notes

This is a strong project backend foundation. For a production deployment, add automated tests, a real job queue/worker, email provider credentials, audit retention policies, secret management and observability.
