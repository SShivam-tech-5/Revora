import api from "./client";

// Auth
export const authApi = {
  register: (payload) => api.post("/auth/register", payload),
  login: (payload) => api.post("/auth/login", payload),
  forgotPassword: (email) => api.post("/auth/forgot-password", { email }),
  resetPassword: (payload) => api.post("/auth/reset-password", payload),
  changePassword: (payload) => api.patch("/auth/change-password", payload),
  logout: () => api.post("/auth/logout"),
  me: () => api.get("/auth/me"),
  requestReactivation: (payload) => api.post("/auth/reactivation-request", payload),
  verifyInvitation: (token) => api.get(`/auth/invitations/${token}`),
  acceptInvitation: (token, payload) => api.post(`/auth/invitations/${token}/accept`, payload),
};

// Admin
export const adminApi = {
  dashboard: () => api.get("/admin/dashboard"),
  listUsers: (params) => api.get("/admin/users", { params }),
  createAdmin: (payload) => api.post("/admin/admins", payload),
  inviteDeveloper: (payload) => api.post("/admin/developers/invite", payload),
  listInvitations: () => api.get("/admin/invitations"),
  resendInvitation: (id) => api.post(`/admin/invitations/${id}/resend`),
  revokeInvitation: (id) => api.patch(`/admin/invitations/${id}/revoke`),
  emailStatus: () => api.get("/admin/email/status"),
  sendTestEmail: (to) => api.post("/admin/email/test", { to }),
  acceptInvitation: (token, payload) => api.post(`/auth/invitations/${token}/accept`, payload),
  setUserStatus: (id, isActive) => api.patch(`/admin/users/${id}/status`, { isActive }),
  listReactivationRequests: () => api.get("/admin/reactivation-requests"),
  approveReactivation: (id) => api.patch(`/admin/reactivation-requests/${id}/approve`),
  rejectReactivation: (id) => api.patch(`/admin/reactivation-requests/${id}/reject`),
};

// Role dashboards
export const dashboardApi = {
  developer: () => api.get("/developer/dashboard"),
  client:    () => api.get("/client/dashboard"),
};

// Client actions
export const clientApi = {
  contactAdmin: (payload) => api.post("/client/contact-admin", payload),
};

// Direct messages (client ↔ admin, admin ↔ anyone)
export const dmApi = {
  listAdmins:  ()           => api.get("/dm/admins"),
  listUsers:   ()           => api.get("/dm/users"),   // admin only — all clients+devs
  listThreads: ()           => api.get("/dm/threads"),
  getThread:   (withUserId) => api.get(`/dm/${withUserId}`),
  delete:      (messageId)  => api.delete(`/dm/${messageId}`),
};


// Projects
export const projectApi = {
  list: (params) => api.get("/projects", { params }),
  get: (id) => api.get(`/projects/${id}`),
  create: (payload) => api.post("/projects", payload),
  update: (id, payload) => api.patch(`/projects/${id}`, payload),
  updateTeam: (id, developers, leadDeveloper) => api.patch(`/projects/${id}/team`, { developers, leadDeveloper }),
  recalcProgress: (id) => api.post(`/projects/${id}/recalculate-progress`),
  delete: (id) => api.delete(`/projects/${id}`),
};


// Tasks
export const taskApi = {
  listForProject: (projectId, params) => api.get(`/tasks/project/${projectId}`, { params }),
  create: (payload) => api.post("/tasks", payload),
  update: (id, payload) => api.patch(`/tasks/${id}`, payload),
  remove: (id) => api.delete(`/tasks/${id}`),
};

// Feedback
export const feedbackApi = {
  listForProject: (projectId) => api.get(`/feedback/project/${projectId}`),
  create: (payload) => api.post("/feedback", payload),
  resolve: (id) => api.patch(`/feedback/${id}/resolve`),
  decide: (id, decision) => api.patch(`/feedback/${id}/decision`, { decision }),
};

// Activity
export const activityApi = {
  listForProject: (projectId, params) => api.get(`/activities/project/${projectId}`, { params }),
};

// Notifications
export const notificationApi = {
  list: () => api.get("/notifications"),
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch("/notifications/read-all"),
};

// Messages
export const messageApi = {
  listForProject: (projectId) => api.get(`/messages/project/${projectId}`),
  delete: (messageId)         => api.delete(`/messages/${messageId}`),
};

// Uploads
export const uploadApi = {
  upload: (formData) =>
    api.post("/uploads", formData, { headers: { "Content-Type": "multipart/form-data" } }),
};

// AI Agent
export const aiAgentApi = {
  dashboard:      ()                   => api.get("/ai-agent/dashboard"),
  userViolations: ()                   => api.get("/ai-agent/user-violations"),
  listAlerts:     (params)             => api.get("/ai-agent/alerts", { params }),
  getAlert:       (id)                 => api.get(`/ai-agent/alerts/${id}`),
  decideAlert:    (id, payload)        => api.post(`/ai-agent/alerts/${id}/decision`, payload),
  reviewAlert:    (id, payload)        => api.patch(`/ai-agent/alerts/${id}/review`, payload),
  approveMessage: (id, note)           => api.post(`/ai-agent/alerts/${id}/approve-message`, { note }),
  rejectMessage:  (id, note)           => api.post(`/ai-agent/alerts/${id}/reject-message`,  { note }),
  listAnalyses:   (params)             => api.get("/ai-agent/analyses", { params }),
  getUserRisk:    (userId)             => api.get(`/ai-agent/user-risk/${userId}`),
  resubmitMessage:(messageId, payload) => api.post(`/ai-agent/messages/${messageId}/resubmit`, payload),
  myWarnings:     ()                   => api.get("/ai-agent/my-warnings"),
};
