/**
 * Admin Notification Agent
 *
 * Creates SecurityAlert records with 24-hour review deadlines, stores masked
 * previews + encrypted pending text, emits real-time Socket.IO alerts to admins
 * (without exposing raw sensitive content in notification payloads), and logs
 * persistent admin notifications.
 */

const SecurityAlert = require("../models/SecurityAlert");
const ActivityLog   = require("../models/ActivityLog");
const { encryptText } = require("../services/cryptoService");
const { redactText }  = require("../services/redactionService");

function getUserModel()         { return require("../../src/models/User"); }
function getNotificationModel() { return require("../../src/models/Notification"); }
const { sendAdminEmailNotifications } = require("../../src/services/notificationService");
const { getPrimaryClientUrl } = require("../../src/config/urls");

const TYPE_TITLES = {
  project_message:   "Suspicious Project Message",
  direct_message:    "Suspicious Direct Message",
  image_upload:      "Suspicious Image Upload",
  screenshot_upload: "Suspicious Screenshot Upload",
  video_upload:      "Suspicious Video Upload",
  screen_recording:  "Suspicious Screen Recording",
  document_upload:   "Suspicious Document Upload",
  audio_upload:      "Suspicious Audio Upload",
  file_upload:       "Suspicious File Upload",
  url_link:          "Suspicious External Link",
};

function buildTitle(activityType, detections, riskLevel, status) {
  if (status === "ANALYSIS_FAILED") {
    return `⚠️ ANALYSIS FAILED (HELD): ${TYPE_TITLES[activityType] || "Content Review Required"}`;
  }
  const prefix =
    riskLevel === "CRITICAL" ? "🚨 CRITICAL:" :
    riskLevel === "HIGH"     ? "🔴 HIGH RISK:" :
    riskLevel === "MEDIUM"   ? "🟡 MEDIUM RISK:" :
                               "🔵 REVIEW REQUIRED:";
  const firstCat = detections?.[0]?.category;
  const desc = firstCat
    ? `${firstCat.replace(/_/g, " ")} Detected`
    : (TYPE_TITLES[activityType] || "Suspicious Activity");
  return `${prefix} ${desc}`;
}

async function notifyAllAdmins(io, type, message, projectId) {
  try {
    const User = getUserModel();
    const Notification = getNotificationModel();
    const admins = await User.find({ role: "admin", isActive: true }).select("_id").lean();
    for (const admin of admins) {
      const notif = await Notification.create({
        recipient: admin._id,
        type,
        message,
        ...(projectId ? { project: projectId } : {}),
      });
      if (io) {
        io.to(`user:${admin._id.toString()}`).emit("notification:new", notif);
      }
    }
  } catch (err) {
    console.error("[AdminNotificationAgent] Admin notification error:", err.message);
  }
}

async function notifyAdmin({
  io,
  analysisDoc,
  analysisResult,
  userId,
  senderRole,
  recipientId,
  recipientRole,
  projectId,
  activityType,
  contentSnapshot,
  rawText,
  messageId,
  messageType,
}) {
  if (analysisResult.delivery_action === "ALLOW" && analysisResult.status === "SAFE") {
    return null;
  }

  const riskLevel = analysisResult.risk_level || "MEDIUM";
  const severity = String(analysisResult.riskCategory || riskLevel).toLowerCase();
  const flaggedAt = analysisResult.flaggedAt || new Date();
  const reviewDeadline =
    analysisResult.reviewDeadline || new Date(flaggedAt.getTime() + 24 * 60 * 60 * 1000);

  const alertTitle = buildTitle(
    activityType,
    analysisResult.detections,
    riskLevel,
    analysisResult.status
  );

  const maskedText = rawText ? redactText(rawText).slice(0, 500) : contentSnapshot?.maskedText;
  const encryptedRawText = rawText ? encryptText(rawText) : null;
  const redactedSuggestion = rawText ? redactText(rawText) : null;

  const enrichedSnapshot = {
    ...(contentSnapshot || {}),
    ...(maskedText ? { maskedText } : {}),
    ...(messageId ? { messageId: messageId.toString() } : {}),
    ...(messageType ? { messageType } : {}),
    ...(projectId ? { projectId: projectId.toString() } : {}),
  };

  let alert;
  try {
    alert = await SecurityAlert.create({
      user:               userId,
      senderRole:         senderRole || undefined,
      recipient:          recipientId || undefined,
      recipientRole:      recipientRole || undefined,
      project:            projectId || undefined,
      aiAnalysis:         analysisDoc._id,
      activityType,
      contentType:        analysisResult.content_type || "MESSAGE",
      riskLevel,
      severity,
      riskScore:          analysisResult.riskScore,
      confidence:         analysisResult.confidence ?? 80,
      alertTitle,
      aiExplanation:      analysisResult.reason || "Content flagged for administrator review.",
      flags:              analysisResult.flags || [],
      detections:         analysisResult.detections || [],
      videoTimestamps:    analysisResult.videoTimestamps || [],
      contentSnapshot:    enrichedSnapshot,
      encryptedRawText,
      redactedSuggestion,
      status:             analysisResult.status === "ANALYSIS_FAILED" ? "ANALYSIS_FAILED" : "PENDING_ADMIN_REVIEW",
      flaggedAt,
      reviewDeadline,
      notificationSent:   false,
    });
  } catch (err) {
    console.error("[AdminNotificationAgent] Failed to create SecurityAlert:", err.message);
    return null;
  }

  try {
    await ActivityLog.create({
      action:     "ai_alert_created",
      targetType: "SecurityAlert",
      targetId:   alert._id,
      aiDecision: {
        riskScore:    analysisResult.riskScore,
        riskLevel,
        riskCategory: severity,
        status:       alert.status,
        flags:        analysisResult.flags || [],
      },
    });
  } catch (err) {
    console.error("[AdminNotificationAgent] ActivityLog write failed:", err.message);
  }

  // Send real-time notification WITHOUT leaking raw sensitive content
  if (io) {
    try {
      const populated = await SecurityAlert.findById(alert._id)
        .populate("user",      "name publicUserId role")
        .populate("recipient", "name publicUserId role")
        .populate("project",   "name")
        .lean();

      io.to("admins").emit("ai:alert", {
        type:      "new_security_alert",
        severity,
        riskLevel,
        alert:     populated,
        timestamp: new Date().toISOString(),
      });

      await SecurityAlert.findByIdAndUpdate(alert._id, { notificationSent: true });
    } catch (err) {
      console.error("[AdminNotificationAgent] Socket emit failed:", err.message);
    }
  }

  // Persistent notification (masked summary only — no raw sensitive payload)
  await notifyAllAdmins(
    io,
    "security_alert",
    `[${riskLevel}] Security alert held for review: ${TYPE_TITLES[activityType] || activityType} (24h review deadline).`,
    projectId
  );

  // Email alert to admins for HIGH / CRITICAL / ANALYSIS_FAILED (never exposing raw sensitive data)
  if (["HIGH", "CRITICAL"].includes(riskLevel) || alert.status === "ANALYSIS_FAILED") {
    const clientUrl = getPrimaryClientUrl();
    setImmediate(() => {
      sendAdminEmailNotifications({
        title:       `Security Alert (${riskLevel}): ${TYPE_TITLES[activityType] || activityType}`,
        summary:     `Revora Security AI held content for administrator review. Review deadline: 24 hours.`,
        details: [
          `Risk Level: ${riskLevel} (${analysisResult.riskScore}/100)`,
          `Content Type: ${analysisResult.content_type || activityType}`,
          `Status: ${alert.status}`,
        ],
        severity:    riskLevel,
        actionUrl:   `${clientUrl}/admin/ai-monitor`,
        actionLabel: "Review in AI Security Monitor",
      }).catch(() => {});
    });
  }

  return alert;
}

module.exports = { notifyAdmin, notifyAllAdmins };
