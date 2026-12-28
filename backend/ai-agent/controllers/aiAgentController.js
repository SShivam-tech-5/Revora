/**
 * AI Agent Controller
 *
 * Implements admin security dashboard KPIs, 6 server-validated atomic admin
 * actions, 24-hour deadline tracking, sender warnings, and sender resubmission.
 */

const SecurityAlert   = require("../models/SecurityAlert");
const AIAnalysis      = require("../models/AIAnalysis");
const UserRiskHistory = require("../models/UserRiskHistory");
const ActivityLog     = require("../models/ActivityLog");
const ApiError        = require("../../src/utils/apiError");
const { decryptText } = require("../services/cryptoService");
const { redactText }  = require("../services/redactionService");
const { recordUserWarning, recordFalsePositive } = require("../agents/riskAssessmentAgent");
const { emitSafeDelivery, evaluateAndGateMessage } = require("../agents/orchestrator");
const { notifyAllAdmins } = require("../agents/adminNotificationAgent");
const { sendReliableNotification } = require("../../src/services/notificationService");

function getMessageModel()       { return require("../../src/models/Message"); }
function getDirectMessageModel() { return require("../../src/models/DirectMessage"); }
function getProjectModel()       { return require("../../src/models/Project"); }

const PENDING_STATUSES = [
  "PENDING_ADMIN_REVIEW",
  "OVERDUE",
  "ANALYSIS_FAILED",
  "REDACTION_REQUIRED",
  "REUPLOAD_REQUIRED",
  "pending",
];

const REJECTED_SENDER_TITLE = "Message Rejected by Revora Security";
const REJECTED_SENDER_BODY = [
  "Your message was reviewed and rejected by the Revora administrator because it contained information that may violate the platform's privacy or security guidelines.",
  "",
  "The message has not been delivered to the recipient.",
  "",
  "Please review the issue, remove sensitive information, and submit a corrected message.",
  "",
  "Repeated violations may result in additional security restrictions.",
].join("\n");

const APPROVED_SENDER_NOTICE =
  "Your held message has been approved by a Revora administrator and delivered to the recipient.";

async function notifySender(io, userId, type, message, projectId, socketEvent, socketPayload, extras = {}) {
  return sendReliableNotification({
    io,
    recipient:        userId,
    type,
    title:            extras.title || null,
    message,
    project:          projectId || null,
    relatedMessageId: extras.relatedMessageId || null,
    reason:           extras.reason || null,
    socketEvent,
    socketPayload,
  });
}

// ─── GET /api/ai-agent/dashboard ──────────────────────────────────────────────
async function getAiDashboard(req, res) {
  const [
    totalAnalyses,
    totalFlagged,
    pendingReviews,
    approvedContent,
    rejectedContent,
    overdueReviews,
    criticalAlerts,
    highRiskAlerts,
    mediumRiskAlerts,
  ] = await Promise.all([
    AIAnalysis.countDocuments(),
    SecurityAlert.countDocuments(),
    SecurityAlert.countDocuments({
      status: { $in: ["PENDING_ADMIN_REVIEW", "ANALYSIS_FAILED", "pending"] },
    }),
    SecurityAlert.countDocuments({ status: { $in: ["APPROVED", "approved"] } }),
    SecurityAlert.countDocuments({ status: { $in: ["REJECTED", "dismissed"] } }),
    SecurityAlert.countDocuments({ status: "OVERDUE" }),
    SecurityAlert.countDocuments({
      riskLevel: "CRITICAL",
      status: { $in: PENDING_STATUSES },
    }),
    SecurityAlert.countDocuments({
      riskLevel: "HIGH",
      status: { $in: PENDING_STATUSES },
    }),
    SecurityAlert.countDocuments({
      riskLevel: "MEDIUM",
      status: { $in: PENDING_STATUSES },
    }),
  ]);

  const recentAlerts = await SecurityAlert.find({ status: { $in: PENDING_STATUSES } })
    .populate("user",      "name publicUserId role")
    .populate("recipient", "name publicUserId role")
    .populate("project",   "name")
    .sort({ createdAt: -1 })
    .limit(6)
    .lean();

  const since7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const weeklyBreakdown = await AIAnalysis.aggregate([
    { $match: { createdAt: { $gte: since7d } } },
    {
      $group: {
        _id:     { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
        count:   { $sum: 1 },
        avgRisk: { $avg: "$riskScore" },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  res.json({
    success: true,
    data: {
      stats: {
        totalAnalyses,
        totalFlagged,
        pendingReviews,
        pendingAlerts: pendingReviews + overdueReviews,
        approvedContent,
        rejectedContent,
        resolvedAlerts: approvedContent + rejectedContent,
        overdueReviews,
        criticalAlerts,
        highRiskAlerts,
        mediumRiskAlerts,
      },
      recentAlerts,
      weeklyBreakdown,
    },
  });
}

// ─── GET /api/ai-agent/user-violations ────────────────────────────────────────
async function listUserViolations(req, res) {
  const histories = await UserRiskHistory.find({
    $or: [
      { warningCount: { $gt: 0 } },
      { highRiskCount: { $gt: 0 } },
      { criticalRiskCount: { $gt: 0 } },
      { mediumRiskCount: { $gt: 0 } },
    ],
  })
    .populate("user", "name publicUserId role email isActive")
    .sort({ warningCount: -1, criticalRiskCount: -1, highRiskCount: -1 })
    .limit(50)
    .lean();

  res.json({ success: true, data: histories });
}

// ─── GET /api/ai-agent/alerts ─────────────────────────────────────────────────
async function listAlerts(req, res) {
  const {
    status, riskLevel, severity, activityType, projectId, userId,
    overdueOnly, page = 1, limit = 20, sortBy = "createdAt", sortOrder = "desc",
  } = req.query;

  const filter = {};
  if (status) {
    if (status === "PENDING_QUEUE") {
      filter.status = { $in: ["PENDING_ADMIN_REVIEW", "OVERDUE", "ANALYSIS_FAILED", "REDACTION_REQUIRED", "REUPLOAD_REQUIRED", "pending"] };
    } else if (status === "PENDING_ADMIN_REVIEW") {
      filter.status = { $in: ["PENDING_ADMIN_REVIEW", "pending"] };
    } else if (status === "APPROVED") {
      filter.status = { $in: ["APPROVED", "approved"] };
    } else if (status === "REJECTED") {
      filter.status = { $in: ["REJECTED", "dismissed"] };
    } else {
      filter.status = status;
    }
  }
  if (riskLevel)           filter.riskLevel    = riskLevel.toUpperCase();
  if (severity)            filter.severity     = severity.toLowerCase();
  if (activityType)        filter.activityType = activityType;
  if (projectId)           filter.project      = projectId;
  if (userId)              filter.user         = userId;
  if (overdueOnly === "true") filter.status    = "OVERDUE";

  const skip = (Number(page) - 1) * Number(limit);
  const sortDir = sortOrder === "asc" ? 1 : -1;

  const [alerts, total] = await Promise.all([
    SecurityAlert.find(filter)
      .populate("user",       "name publicUserId role")
      .populate("recipient",  "name publicUserId role")
      .populate("project",    "name")
      .populate("reviewedBy", "name publicUserId")
      .sort({ isOverdue: -1, [sortBy]: sortDir })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    SecurityAlert.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data:    alerts,
    pagination: {
      total,
      page:       Number(page),
      limit:      Number(limit),
      totalPages: Math.ceil(total / Number(limit)),
    },
  });
}

// ─── GET /api/ai-agent/alerts/:id ─────────────────────────────────────────────
async function getAlert(req, res) {
  const alert = await SecurityAlert.findById(req.params.id)
    .select("+encryptedRawText")
    .populate("user",       "name publicUserId role email")
    .populate("recipient",  "name publicUserId role")
    .populate("project",    "name description status")
    .populate("reviewedBy", "name publicUserId")
    .populate({ path: "aiAnalysis", select: "-rawAiResponse" })
    .lean();

  if (!alert) throw new ApiError(404, "Alert not found");

  // Only decrypt for authorized admin when item is not rejected/wiped
  const adminEvidenceText =
    alert.status !== "REJECTED" && alert.encryptedRawText
      ? decryptText(alert.encryptedRawText)
      : null;

  delete alert.encryptedRawText;

  res.json({
    success: true,
    data: { ...alert, adminEvidenceText },
  });
}

// ─── Core Atomic Decision Executor (6 Admin Actions) ──────────────────────────
const VALID_ACTIONS = [
  "APPROVE",
  "REJECT",
  "REQUEST_REDACTION",
  "REQUEST_REUPLOAD",
  "ESCALATE",
  "MARK_FALSE_POSITIVE",
];

async function executeAlertDecision({ alertId, action, note, adminUser, io }) {
  const normalizedAction = String(action || "").toUpperCase();
  if (!VALID_ACTIONS.includes(normalizedAction)) {
    throw new ApiError(400, `action must be one of: ${VALID_ACTIONS.join(", ")}`);
  }

  const now = new Date();
  const existing = await SecurityAlert.findById(alertId).select("+encryptedRawText");
  if (!existing) throw new ApiError(404, "Alert not found");

  if (!PENDING_STATUSES.includes(existing.status)) {
    throw new ApiError(400, `Alert is already finalized with status ${existing.status}`);
  }

  const { messageId, messageType } = existing.contentSnapshot || {};
  const isDM = messageType === "direct_message";
  const MsgModel = messageId ? (isDM ? getDirectMessageModel() : getMessageModel()) : null;

  // ── 5. ESCALATE (keeps reviewable, marks escalated) ──
  if (normalizedAction === "ESCALATE") {
    const updated = await SecurityAlert.findOneAndUpdate(
      { _id: alertId, status: { $in: PENDING_STATUSES } },
      {
        $set: {
          escalated:   true,
          escalatedAt: now,
          adminNote:   note || existing.adminNote,
        },
      },
      { new: true }
    );
    if (!updated) throw new ApiError(409, "Alert state changed concurrently");

    await ActivityLog.create({
      action:        "admin_alert_escalated",
      performedBy:   adminUser._id,
      targetType:    "SecurityAlert",
      targetId:      updated._id,
      adminDecision: { action: "ESCALATE", note },
    });

    await notifyAllAdmins(
      io,
      "security_escalated",
      `ESCALATED: Security alert (${updated.riskLevel}) requires urgent administrator review.`,
      updated.project
    );
    if (io) {
      io.to("admins").emit("ai:alert_reviewed", {
        alertId: updated._id,
        action:  "ESCALATE",
        status:  updated.status,
      });
    }
    return { alert: updated, message: "Alert escalated to all administrators" };
  }

  // ── 1 & 6. APPROVE or MARK_FALSE_POSITIVE ──
  if (normalizedAction === "APPROVE" || normalizedAction === "MARK_FALSE_POSITIVE") {
    const isFP = normalizedAction === "MARK_FALSE_POSITIVE";
    const updated = await SecurityAlert.findOneAndUpdate(
      { _id: alertId, status: { $in: PENDING_STATUSES } },
      {
        $set: {
          status:        "APPROVED",
          falsePositive: isFP,
          reviewedBy:    adminUser._id,
          reviewedAt:    now,
          adminNote:     note || (isFP ? "Marked false positive — content delivered" : "Approved by administrator"),
          deliveredAt:   now,
        },
      },
      { new: true }
    );
    if (!updated) throw new ApiError(409, "Alert was already reviewed by another administrator");

    if (existing.aiAnalysis) {
      await AIAnalysis.findByIdAndUpdate(existing.aiAnalysis, {
        contentStatus: "APPROVED",
        reviewStatus:  "reviewed",
        adminDecision: isFP ? "false_positive" : "approved",
        adminId:       adminUser._id,
        adminNote:     note || undefined,
        reviewedAt:    now,
      });
    }

    if (isFP) {
      await recordFalsePositive(existing.user);
    }

    // Atomically deliver message ONCE (guard: deliveredAt === null)
    if (MsgModel && messageId) {
      const msg = await MsgModel.findOneAndUpdate(
        { _id: messageId, deliveredAt: null },
        {
          $set: {
            aiStatus:      "APPROVED",
            isBlocked:     false,
            blockedReason: null,
            deliveredAt:   now,
          },
        },
        { new: true }
      );
      if (msg) {
        await emitSafeDelivery({
          io,
          isDM,
          messageDoc:  msg,
          projectId:   msg.project,
          senderId:    msg.sender?.toString(),
          recipientId: msg.recipient?.toString(),
        });
      }
      if (io) {
        io.to(`user:${existing.user.toString()}`).emit(
          isDM ? "dm:approved" : "message:approved",
          { messageId: messageId.toString() }
        );
      }
    }

    await notifySender(
      io,
      existing.user,
      "security_approved",
      APPROVED_SENDER_NOTICE,
      existing.project,
      null,
      null
    );

    await ActivityLog.create({
      action:        isFP ? "admin_marked_false_positive" : "admin_message_approved",
      performedBy:   adminUser._id,
      targetType:    "SecurityAlert",
      targetId:      updated._id,
      adminDecision: { action: normalizedAction, note, messageId },
    });

    if (io) {
      io.to("admins").emit("ai:alert_reviewed", {
        alertId: updated._id,
        action:  normalizedAction,
        status:  "APPROVED",
      });
    }

    return {
      alert: updated,
      message: isFP
        ? "Marked as false positive and delivered"
        : "Content approved and delivered to recipient",
    };
  }

  // ── 2. REJECT (permanently remove sensitive content & GUARANTEED sender notification) ──
  if (normalizedAction === "REJECT") {
    if (!adminUser || adminUser.role !== "admin") {
      throw new ApiError(403, "Only authorized administrators can reject content");
    }

    // Sanitize rejection reason so raw sensitive text is never leaked in notifications
    const rawReason = note?.trim() || existing.aiExplanation || "Sensitive or policy-violating information detected.";
    const rejectionReason = redactText(rawReason).slice(0, 300);

    // Guarantee persistent sender notification is created & stored BEFORE finalizing rejection
    const notifResult = await notifySender(
      io,
      existing.user,
      "MESSAGE_REJECTED",
      REJECTED_SENDER_BODY,
      existing.project,
      isDM ? "dm:rejected" : "message:rejected",
      {
        messageId:  messageId ? messageId.toString() : null,
        reason:     rejectionReason,
        rejectedAt: now.toISOString(),
        title:      REJECTED_SENDER_TITLE,
      },
      {
        title:            REJECTED_SENDER_TITLE,
        relatedMessageId: (messageId || existing._id).toString(),
        reason:           rejectionReason,
      }
    );

    if (!notifResult?.created || !notifResult?.notification?._id) {
      throw new ApiError(500, "Rejection aborted: failed to persist mandatory sender warning notification");
    }

    const updated = await SecurityAlert.findOneAndUpdate(
      { _id: alertId, status: { $in: PENDING_STATUSES } },
      {
        $set: {
          status:                       "REJECTED",
          reviewedBy:                   adminUser._id,
          reviewedAt:                   now,
          adminNote:                    rejectionReason,
          encryptedRawText:             null,
          redactedSuggestion:           null,
          "contentSnapshot.maskedText": "[REMOVED PER RETENTION POLICY]",
        },
      },
      { new: true }
    );
    if (!updated) throw new ApiError(409, "Alert was already reviewed by another administrator");

    if (existing.aiAnalysis) {
      await AIAnalysis.findByIdAndUpdate(existing.aiAnalysis, {
        contentStatus:                "REJECTED",
        reviewStatus:                 "reviewed",
        adminDecision:                "rejected",
        adminId:                      adminUser._id,
        adminNote:                    rejectionReason,
        reviewedAt:                   now,
        encryptedRawText:             null,
        "contentSnapshot.maskedText": "[REMOVED PER RETENTION POLICY]",
      });
    }

    // Permanently remove from active communication storage
    if (MsgModel && messageId) {
      await MsgModel.findByIdAndDelete(messageId);
    }

    // Issue private warning in UserRiskHistory
    await recordUserWarning({
      userId:   existing.user,
      alertId:  updated._id,
      reason:   rejectionReason,
      severity: existing.riskLevel,
      adminId:  adminUser._id,
    });

    // Feature 2E: Complete Admin Audit Log with notification creation & delivery status
    await ActivityLog.create({
      action:        "admin_message_rejected",
      performedBy:   adminUser._id,
      targetType:    "SecurityAlert",
      targetId:      updated._id,
      details: {
        administratorId:            adminUser._id,
        senderId:                   existing.user,
        messageId:                  messageId || null,
        rejectedAt:                 now.toISOString(),
        notificationCreated:        notifResult.created,
        notificationId:             notifResult.notification._id,
        notificationDeliveryStatus: notifResult.deliveryStatus,
        notificationDeliveryError:  notifResult.deliveryError || null,
      },
      adminDecision: { action: "REJECT", note: rejectionReason, messageId },
    });

    if (io) {
      io.to("admins").emit("ai:alert_reviewed", {
        alertId: updated._id,
        action:  "REJECT",
        status:  "REJECTED",
      });
    }

    return {
      alert: updated,
      notification: notifResult.notification,
      message: "Content rejected, sensitive payload removed, and rejection warning notification saved & dispatched",
    };
  }

  // ── 3 & 4. REQUEST_REDACTION or REQUEST_REUPLOAD ──
  const nextStatus = normalizedAction === "REQUEST_REDACTION" ? "REDACTION_REQUIRED" : "REUPLOAD_REQUIRED";
  const rawPlain = existing.encryptedRawText ? decryptText(existing.encryptedRawText) : "";
  const suggestion =
    normalizedAction === "REQUEST_REDACTION"
      ? existing.redactedSuggestion || (rawPlain ? redactText(rawPlain) : existing.contentSnapshot?.maskedText || "")
      : null;

  const updated = await SecurityAlert.findOneAndUpdate(
    { _id: alertId, status: { $in: PENDING_STATUSES } },
    {
      $set: {
        status:             nextStatus,
        reviewedBy:         adminUser._id,
        reviewedAt:         now,
        adminNote:          note || (normalizedAction === "REQUEST_REDACTION"
          ? "Please remove or redact sensitive info and resubmit."
          : "Please upload a clean file without sensitive information."),
        redactedSuggestion: suggestion,
      },
    },
    { new: true }
  );
  if (!updated) throw new ApiError(409, "Alert was already reviewed by another administrator");

  if (existing.aiAnalysis) {
    await AIAnalysis.findByIdAndUpdate(existing.aiAnalysis, {
      contentStatus: nextStatus,
      reviewStatus:  "reviewed",
      adminDecision: normalizedAction === "REQUEST_REDACTION" ? "redaction_requested" : "reupload_requested",
      adminId:       adminUser._id,
      adminNote:     updated.adminNote,
      reviewedAt:    now,
    });
  }

  if (MsgModel && messageId) {
    await MsgModel.findByIdAndUpdate(messageId, {
      $set: {
        aiStatus:           nextStatus,
        isBlocked:          true,
        blockedReason:      updated.adminNote,
        redactedSuggestion: suggestion,
      },
    });
  }

  const senderMsg =
    normalizedAction === "REQUEST_REDACTION"
      ? `Administrator requested redaction before delivery: ${updated.adminNote}`
      : `Administrator requested re-upload without sensitive information: ${updated.adminNote}`;

  await notifySender(
    io,
    existing.user,
    normalizedAction === "REQUEST_REDACTION" ? "security_redaction_required" : "security_reupload_required",
    senderMsg,
    existing.project,
    isDM
      ? (normalizedAction === "REQUEST_REDACTION" ? "dm:redaction_required" : "dm:reupload_required")
      : (normalizedAction === "REQUEST_REDACTION" ? "message:redaction_required" : "message:reupload_required"),
    {
      messageId:          messageId ? messageId.toString() : null,
      status:             nextStatus,
      reason:             updated.adminNote,
      redactedSuggestion: suggestion,
    }
  );

  await ActivityLog.create({
    action:        normalizedAction === "REQUEST_REDACTION" ? "admin_requested_redaction" : "admin_requested_reupload",
    performedBy:   adminUser._id,
    targetType:    "SecurityAlert",
    targetId:      updated._id,
    adminDecision: { action: normalizedAction, note: updated.adminNote },
  });

  if (io) {
    io.to("admins").emit("ai:alert_reviewed", {
      alertId: updated._id,
      action:  normalizedAction,
      status:  nextStatus,
    });
  }

  return { alert: updated, message: senderMsg };
}

// ─── POST /api/ai-agent/alerts/:id/decision ───────────────────────────────────
async function decideAlert(req, res) {
  const { action, note } = req.body;
  const result = await executeAlertDecision({
    alertId:   req.params.id,
    action,
    note,
    adminUser: req.user,
    io:        req.app.get("io"),
  });
  res.json({ success: true, message: result.message, data: result.alert });
}

// Legacy compatibility endpoints mapped to the atomic decision engine
async function reviewAlert(req, res) {
  const map = { approved: "APPROVE", dismissed: "REJECT", escalated: "ESCALATE" };
  const mapped = map[String(req.body.action || "").toLowerCase()] || req.body.action;
  const result = await executeAlertDecision({
    alertId:   req.params.id,
    action:    mapped,
    note:      req.body.note,
    adminUser: req.user,
    io:        req.app.get("io"),
  });
  res.json({ success: true, message: result.message, data: result.alert });
}

async function approveMessage(req, res) {
  const result = await executeAlertDecision({
    alertId:   req.params.id,
    action:    "APPROVE",
    note:      req.body.note,
    adminUser: req.user,
    io:        req.app.get("io"),
  });
  res.json({ success: true, message: result.message, data: result.alert });
}

async function rejectMessage(req, res) {
  const result = await executeAlertDecision({
    alertId:   req.params.id,
    action:    "REJECT",
    note:      req.body.note,
    adminUser: req.user,
    io:        req.app.get("io"),
  });
  res.json({ success: true, message: result.message, data: result.alert });
}

// ─── POST /api/ai-agent/messages/:messageId/resubmit ──────────────────────────
// Sender submits redacted / cleaned content → re-runs full AI security scan
async function resubmitMessage(req, res) {
  const { messageId } = req.params;
  const { text, attachment, messageType = "project_message" } = req.body;

  const isDM = messageType === "direct_message";
  const MsgModel = isDM ? getDirectMessageModel() : getMessageModel();
  const msg = await MsgModel.findById(messageId);
  if (!msg) throw new ApiError(404, "Message not found");

  if (msg.sender.toString() !== req.user._id.toString()) {
    throw new ApiError(403, "Only the original sender can resubmit this message");
  }
  if (!msg.isBlocked || msg.deliveredAt) {
    throw new ApiError(400, "This message has already been delivered");
  }

  const cleanedText = typeof text === "string" ? text.trim() : msg.text;
  if (!cleanedText && !attachment?.url && !msg.attachment?.url) {
    throw new ApiError(400, "Corrected text or attachment is required");
  }

  // Close previous pending/redaction alert if present
  if (msg.blockedAlertId) {
    await SecurityAlert.findByIdAndUpdate(msg.blockedAlertId, {
      $set: {
        status:                       "REJECTED",
        adminNote:                    "Superseded by sender's redacted resubmission",
        encryptedRawText:             null,
        "contentSnapshot.maskedText": "[SUPERSEDED BY RESUBMISSION]",
      },
    }).catch(() => {});
  }

  msg.text = cleanedText;
  if (attachment?.url) msg.attachment = attachment;
  msg.aiStatus = "PROCESSING";
  msg.isBlocked = true;
  msg.blockedReason = null;
  msg.redactedSuggestion = null;
  msg.blockedAlertId = null;
  await msg.save();

  let projectName = "";
  let projectDescription = "";
  if (!isDM && msg.project) {
    const Project = getProjectModel();
    const p = await Project.findById(msg.project).select("name description").lean();
    projectName = p?.name || "";
    projectDescription = p?.description || "";
  }

  const io = req.app.get("io");
  const scanResult = await evaluateAndGateMessage({
    messageId:          msg._id,
    text:               cleanedText,
    attachment:         msg.attachment?.url ? msg.attachment : null,
    userId:             req.user._id.toString(),
    senderRole:         req.user.role,
    recipientId:        msg.recipient?.toString(),
    projectId:          msg.project?.toString(),
    projectName,
    projectDescription,
    messageType,
    io,
  });

  res.json({
    success: true,
    message:
      scanResult.delivery_action === "ALLOW"
        ? "Redacted content passed security scan and was delivered."
        : "Resubmitted content still requires administrator review and remains held.",
    data: {
      messageId:      msg._id,
      status:         scanResult.status,
      deliveryAction: scanResult.delivery_action,
      reason:         scanResult.reason,
    },
  });
}

// ─── GET /api/ai-agent/my-warnings (Private to current user) ─────────────────
async function getMyWarnings(req, res) {
  const history = await UserRiskHistory.findOne({ user: req.user._id })
    .select("warningCount rejectedCount warnings")
    .lean();

  res.json({
    success: true,
    data: {
      warningCount:  history?.warningCount || 0,
      rejectedCount: history?.rejectedCount || 0,
      warnings:      (history?.warnings || []).slice(-10).reverse(),
    },
  });
}

// ─── GET /api/ai-agent/analyses ───────────────────────────────────────────────
async function listAnalyses(req, res) {
  const { riskCategory, riskLevel, contentStatus, activityType, userId, projectId, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (riskCategory)  filter.riskCategory  = riskCategory;
  if (riskLevel)     filter.riskLevel     = riskLevel.toUpperCase();
  if (contentStatus) filter.contentStatus = contentStatus;
  if (activityType)  filter.activityType  = activityType;
  if (userId)        filter.user          = userId;
  if (projectId)     filter.project       = projectId;

  const skip = (Number(page) - 1) * Number(limit);

  const [analyses, total] = await Promise.all([
    AIAnalysis.find(filter)
      .select("-rawAiResponse -encryptedRawText")
      .populate("user",      "name publicUserId role")
      .populate("recipient", "name publicUserId role")
      .populate("project",   "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit))
      .lean(),
    AIAnalysis.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data:    analyses,
    pagination: {
      total,
      page:       Number(page),
      limit:      Number(limit),
      totalPages: Math.ceil(total / Number(limit)),
    },
  });
}

// ─── GET /api/ai-agent/user-risk/:userId ──────────────────────────────────────
async function getUserRisk(req, res) {
  const { userId } = req.params;

  const [history, recentAlerts] = await Promise.all([
    UserRiskHistory.findOne({ user: userId })
      .populate("user", "name publicUserId role email")
      .lean(),
    SecurityAlert.find({ user: userId })
      .sort({ createdAt: -1 })
      .limit(10)
      .select("alertTitle riskLevel severity riskScore status createdAt activityType reviewDeadline")
      .lean(),
  ]);

  if (!history) {
    return res.json({ success: true, data: { assessed: false, userId, recentAlerts } });
  }

  res.json({ success: true, data: { ...history, recentAlerts } });
}

module.exports = {
  getAiDashboard,
  listUserViolations,
  listAlerts,
  getAlert,
  decideAlert,
  reviewAlert,
  approveMessage,
  rejectMessage,
  resubmitMessage,
  getMyWarnings,
  listAnalyses,
  getUserRisk,
};
