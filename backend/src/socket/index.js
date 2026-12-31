const jwt           = require("jsonwebtoken");
const Project       = require("../models/Project");
const Message       = require("../models/Message");
const DirectMessage = require("../models/DirectMessage");
const User          = require("../models/User");
const { evaluateAndGateMessage } = require("../../ai-agent/agents/orchestrator");
const { deliverPendingNotificationsOnReconnect } = require("../services/notificationService");

function initSocket(io) {
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error("Authentication required"));
      socket.user = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      next();
    } catch {
      next(new Error("Invalid socket token"));
    }
  });

  io.on("connection", (socket) => {
    const userId = socket.user.id;
    socket.join(`user:${userId}`);

    if (socket.user.role === "admin") {
      socket.join("admins");
    }

    // Deliver any persisted unread notifications (including MESSAGE_REJECTED) queued while offline
    deliverPendingNotificationsOnReconnect(io, userId, socket);

    /* ── Project room join ── */
    socket.on("project:join", async (projectId) => {
      try {
        const project = await Project.findById(projectId);
        if (!project) return;

        const allowed =
          socket.user.role === "admin" ||
          project.client.equals(userId) ||
          project.developers.some((id) => id.equals(userId));

        if (allowed) socket.join(`project:${projectId}`);
      } catch (error) {
        socket.emit("socket:error", { message: error.message });
      }
    });

    /* ── Project message (PRE-DELIVERY AI GATE) ── */
    socket.on("message:send", async ({ projectId, text, attachment }) => {
      try {
        const trimmedText = text?.trim() || "";
        if (!trimmedText && !attachment?.url) return;

        const project = await Project.findById(projectId);
        if (!project) return;

        const allowed =
          socket.user.role === "admin" ||
          project.client.equals(userId) ||
          project.developers.some((id) => id.equals(userId));

        if (!allowed) return;

        // Always create in PROCESSING + isBlocked: true so recipients NEVER see it prematurely
        const message = await Message.create({
          project:    projectId,
          sender:     userId,
          text:       trimmedText,
          attachment: attachment?.url ? attachment : undefined,
          aiStatus:   "PROCESSING",
          isBlocked:  true,
        });

        // Acknowledge PROCESSING to sender only
        socket.emit("message:processing", {
          messageId: message._id.toString(),
          projectId: projectId.toString(),
          text:      trimmedText,
          attachment: attachment?.url ? attachment : undefined,
          createdAt: message.createdAt,
        });

        // Pre-delivery gate: delivers message:new immediately if SAFE, or holds for 24h admin review
        setImmediate(() => {
          evaluateAndGateMessage({
            messageId:          message._id,
            text:               trimmedText,
            attachment:         attachment?.url ? attachment : null,
            userId,
            senderRole:         socket.user.role,
            projectId,
            projectName:        project.name,
            projectDescription: project.description,
            messageType:        "project_message",
            io,
          }).catch((err) => console.error("[Socket AI] Project message gate error:", err.message));
        });
      } catch (error) {
        socket.emit("socket:error", { message: error.message });
      }
    });

    /* ── Direct message (PRE-DELIVERY AI GATE) ── */
    socket.on("dm:send", async ({ recipientId, text, attachment }) => {
      try {
        const trimmed = text?.trim() || "";
        if (!trimmed && !attachment?.url) return;

        const sender = socket.user;
        const recipient = await User.findById(recipientId).select("role");
        if (!recipient) return socket.emit("socket:error", { message: "Recipient not found" });

        // Security: clients & developers can only DM admins; admins can DM anyone
        if (sender.role !== "admin" && recipient.role !== "admin") {
          return socket.emit("socket:error", { message: "Direct messages are only supported with admins" });
        }

        const dm = await DirectMessage.create({
          sender:     userId,
          recipient:  recipientId,
          text:       trimmed,
          attachment: attachment?.url ? attachment : undefined,
          aiStatus:   "PROCESSING",
          isBlocked:  true,
        });

        socket.emit("dm:processing", {
          messageId:   dm._id.toString(),
          recipientId: recipientId.toString(),
          text:        trimmed,
          createdAt:   dm.createdAt,
        });

        setImmediate(() => {
          evaluateAndGateMessage({
            messageId:     dm._id,
            text:          trimmed,
            attachment:    attachment?.url ? attachment : null,
            userId,
            senderRole:    socket.user.role,
            recipientId,
            recipientRole: recipient.role,
            projectId:     null,
            projectName:   null,
            messageType:   "direct_message",
            io,
          }).catch((err) => console.error("[Socket AI] DM gate error:", err.message));
        });
      } catch (error) {
        socket.emit("socket:error", { message: error.message });
      }
    });
  });
}

module.exports = initSocket;
