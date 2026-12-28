const Notification = require("../models/Notification");
const Project = require("../models/Project");
const User = require("../models/User");
const { sendMail, isMailConfigured } = require("../config/mail");
const {
  buildProjectNotificationEmail,
  buildAdminNotificationEmail,
} = require("./emailTemplateService");
const { getPrimaryClientUrl } = require("../config/urls");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Reliable Notification Service (Feature 2C)
 *
 * 1. Persists notification in MongoDB FIRST (idempotent per recipient+type+relatedMessageId)
 * 2. Attempts real-time Socket.IO delivery with retry when recipient is online
 * 3. Keeps offline/failed deliveries queued as "pending"/"failed" in MongoDB for
 *    automatic delivery when the user reconnects or polls /api/notifications
 */
async function sendReliableNotification({
  io,
  recipient,
  type,
  title = null,
  message,
  project = null,
  relatedMessageId = null,
  reason = null,
  socketEvent = null,
  socketPayload = null,
}) {
  if (!recipient) throw new Error("Notification recipient is required");
  if (!type) throw new Error("Notification type is required");
  if (!message) throw new Error("Notification message is required");

  const relId = relatedMessageId ? String(relatedMessageId) : null;
  let notification;

  if (relId) {
    notification = await Notification.findOneAndUpdate(
      { recipient, type, relatedMessageId: relId },
      {
        $setOnInsert: {
          recipient,
          type,
          title,
          message,
          project:          project || null,
          relatedMessageId: relId,
          reason:           reason || null,
          read:             false,
          deliveryStatus:   "pending",
          deliveryAttempts: 0,
        },
      },
      { upsert: true, new: true }
    ).populate("project", "name");
  } else {
    notification = await Notification.create({
      recipient,
      type,
      title,
      message,
      project:          project || null,
      relatedMessageId: null,
      reason:           reason || null,
      read:             false,
      deliveryStatus:   "pending",
      deliveryAttempts: 0,
    });
    notification = await notification.populate("project", "name");
  }

  let deliveryStatus = notification.deliveryStatus || "pending";
  let deliveryError = null;
  let attempts = notification.deliveryAttempts || 0;

  if (io) {
    const room = `user:${recipient.toString()}`;
    try {
      const sockets = await io.in(room).fetchSockets();
      if (sockets.length > 0) {
        const serialized = notification.toJSON();
        for (let i = 0; i < 3; i++) {
          attempts += 1;
          try {
            io.to(room).emit("notification:new", serialized);
            if (socketEvent) {
              io.to(room).emit(socketEvent, socketPayload || serialized);
            }
            deliveryStatus = "delivered";
            deliveryError = null;
            break;
          } catch (emitErr) {
            deliveryError = emitErr.message;
            deliveryStatus = "failed";
            console.error(
              `[NotificationService] Socket delivery attempt ${attempts} failed for user ${recipient}:`,
              emitErr.message
            );
            if (i < 2) await sleep(150 * (i + 1));
          }
        }
      } else {
        deliveryStatus = "pending";
      }
    } catch (err) {
      attempts += 1;
      deliveryStatus = "failed";
      deliveryError = err.message;
      console.error(`[NotificationService] Socket room check failed for user ${recipient}:`, err.message);
    }
  }

  await Notification.findByIdAndUpdate(notification._id, {
    $set: {
      deliveryStatus,
      deliveryAttempts:  attempts,
      lastDeliveryError: deliveryError,
      ...(deliveryStatus === "delivered" ? { deliveredAt: new Date() } : {}),
    },
  });

  notification.deliveryStatus = deliveryStatus;
  notification.deliveryAttempts = attempts;
  notification.lastDeliveryError = deliveryError;

  return {
    notification,
    created:        true,
    deliveryStatus,
    deliveryError,
  };
}

/**
 * Backward-compatible helper used across existing controllers.
 */
async function notify(io, recipient, type, message, project, options = {}) {
  const res = await sendReliableNotification({
    io,
    recipient,
    type,
    message,
    project,
    ...options,
  });
  return res.notification;
}

/**
 * Re-deliver persisted pending/failed notifications when a user reconnects via Socket.IO.
 */
async function deliverPendingNotificationsOnReconnect(io, userId, socket) {
  if (!userId || !socket) return 0;
  try {
    const pending = await Notification.find({
      recipient:      userId,
      read:           false,
      deliveryStatus: { $in: ["pending", "failed"] },
    })
      .populate("project", "name")
      .sort({ createdAt: 1 })
      .limit(25);

    if (pending.length === 0) return 0;

    for (const notif of pending) {
      socket.emit("notification:new", notif.toJSON());
      await Notification.findByIdAndUpdate(notif._id, {
        $set: {
          deliveryStatus:    "delivered",
          deliveredAt:       new Date(),
          lastDeliveryError: null,
        },
        $inc: { deliveryAttempts: 1 },
      });
    }
    return pending.length;
  } catch (err) {
    console.error("[NotificationService] Reconnect sync failed:", err.message);
    return 0;
  }
}

async function sendProjectEmailNotifications({
  projectId,
  title,
  summary,
  recipientIds = [],
  excludeUserId = null,
}) {
  if (!isMailConfigured() || !recipientIds.length) return { sent: 0, failed: 0 };
  try {
    const project = projectId ? await Project.findById(projectId).select("name").lean() : null;
    const uniqueIds = [...new Set(recipientIds.map(String))].filter(
      (id) => !excludeUserId || id !== String(excludeUserId)
    );
    if (!uniqueIds.length) return { sent: 0, failed: 0 };

    const users = await User.find({ _id: { $in: uniqueIds }, isActive: true })
      .select("name email")
      .lean();

    const clientUrl = getPrimaryClientUrl();
    const actionUrl = projectId ? `${clientUrl}/projects/${projectId}` : clientUrl;

    let sent = 0;
    let failed = 0;
    for (const u of users) {
      if (!u.email) continue;
      const mail = buildProjectNotificationEmail({
        recipientName: u.name,
        projectName:   project?.name || "",
        title,
        summary,
        actionUrl,
      });
      try {
        await sendMail({ to: u.email, subject: mail.subject, text: mail.text, html: mail.html });
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    return { sent, failed };
  } catch (err) {
    console.error("[NotificationService] Project email error:", err.message);
    return { sent: 0, failed: 1 };
  }
}

async function sendAdminEmailNotifications({
  title,
  summary,
  details = [],
  severity = "INFO",
  actionUrl = null,
  actionLabel = "Open Admin Dashboard",
}) {
  if (!isMailConfigured()) return { sent: 0, failed: 0 };
  try {
    const admins = await User.find({ role: "admin", isActive: true }).select("name email").lean();
    const clientUrl = getPrimaryClientUrl();
    const targetUrl = actionUrl || `${clientUrl}/admin`;

    let sent = 0;
    let failed = 0;
    for (const admin of admins) {
      if (!admin.email) continue;
      const mail = buildAdminNotificationEmail({
        adminName: admin.name,
        title,
        summary,
        details,
        severity,
        actionUrl: targetUrl,
        actionLabel,
      });
      try {
        await sendMail({ to: admin.email, subject: mail.subject, text: mail.text, html: mail.html });
        sent += 1;
      } catch {
        failed += 1;
      }
    }
    return { sent, failed };
  } catch (err) {
    console.error("[NotificationService] Admin email error:", err.message);
    return { sent: 0, failed: 1 };
  }
}

module.exports = {
  notify,
  sendReliableNotification,
  deliverPendingNotificationsOnReconnect,
  sendProjectEmailNotifications,
  sendAdminEmailNotifications,
};
