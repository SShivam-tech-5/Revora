/**
 * AI Agent Orchestrator — Pre-Delivery Privacy Gate & Media Pipeline
 *
 * Implements strict Section 8 Delivery Policy:
 *  - Messages & attachments are created in PROCESSING (isBlocked: true) state
 *  - SAFE content is atomically marked SAFE (isBlocked: false) and delivered immediately
 *  - Suspicious / sensitive / failed content is HELD in PENDING_ADMIN_REVIEW or
 *    ANALYSIS_FAILED, NEVER delivered to recipients, and queued for 24h admin review
 */

const AIAnalysis                    = require("../models/AIAnalysis");
const ActivityLog                   = require("../models/ActivityLog");
const { analyseMessage }            = require("./messageAnalysisAgent");
const { analyseImage }              = require("./imageAnalysisAgent");
const { analyseVideo }              = require("./videoAnalysisAgent");
const { analyseDocumentOrAudio }    = require("./documentAudioAnalysisAgent");
const { detectSuspiciousPatterns }  = require("./suspiciousActivityAgent");
const { updateUserRiskHistory }     = require("./riskAssessmentAgent");
const { notifyAdmin }               = require("./adminNotificationAgent");
const { encryptText }               = require("../services/cryptoService");
const { redactText }                = require("../services/redactionService");
const { enforceDeliveryPolicy }     = require("../services/policyService");

function getMessageModel()       { return require("../../src/models/Message"); }
function getDirectMessageModel() { return require("../../src/models/DirectMessage"); }
function getUserModel()          { return require("../../src/models/User"); }
function getProjectModel()       { return require("../../src/models/Project"); }
const { sendReliableNotification } = require("../../src/services/notificationService");

const HELD_SENDER_NOTICE =
  "Your message has been temporarily held by Revora Security AI because potentially sensitive information was detected. The message has not been delivered to the recipient and is awaiting administrator review.";

const FAILED_SENDER_NOTICE =
  "Your message is temporarily held because security verification could not complete. An administrator will review it shortly.";

function anonymiseForRole(baseMsg, viewerRole) {
  const senderRole = baseMsg.sender?.role;
  if (viewerRole === "admin") return baseMsg;
  if (viewerRole === "client" && senderRole === "developer") {
    return {
      ...baseMsg,
      sender: { _id: baseMsg.sender._id, role: "developer", name: "Developer", publicUserId: "DEV", avatar: null },
    };
  }
  if (viewerRole === "developer" && senderRole === "client") {
    return {
      ...baseMsg,
      sender: { _id: baseMsg.sender._id, role: "client", name: "Project Client", publicUserId: "CLIENT", avatar: null },
    };
  }
  return baseMsg;
}

async function emitSafeDelivery({ io, isDM, messageDoc, projectId, senderId, recipientId }) {
  if (!io || !messageDoc) return;
  if (isDM) {
    const populated = await messageDoc.populate([
      { path: "sender",    select: "name role publicUserId" },
      { path: "recipient", select: "name role publicUserId" },
    ]);
    io.to(`user:${senderId}`).to(`user:${recipientId}`).emit("dm:new", populated);
  } else {
    const populated = await messageDoc.populate("sender", "name role avatar publicUserId");
    const baseMsg = populated.toObject();
    const roomSockets = await io.in(`project:${projectId}`).fetchSockets();
    for (const sock of roomSockets) {
      const payload = anonymiseForRole(baseMsg, sock.user?.role);
      sock.emit("message:new", payload);
    }
  }
}

async function notifySenderHeld({ io, userId, projectId, isDM, messageId, status, reason, redactedSuggestion, detections }) {
  const noticeText = status === "ANALYSIS_FAILED" ? FAILED_SENDER_NOTICE : HELD_SENDER_NOTICE;
  try {
    await sendReliableNotification({
      io,
      recipient:        userId,
      type:             "security_hold",
      title:            "Message Held for Security Review",
      message:          noticeText,
      project:          projectId || null,
      relatedMessageId: messageId.toString(),
      reason:           redactText(reason || "").slice(0, 300),
      socketEvent:      isDM ? "dm:held" : "message:held",
      socketPayload: {
        messageId:          messageId.toString(),
        projectId:          projectId ? projectId.toString() : null,
        status,
        notice:             noticeText,
        reason,
        redactedSuggestion,
        detections:         detections || [],
      },
    });
  } catch (err) {
    console.error("[Orchestrator] Failed to notify sender of hold:", err.message);
  }
}

async function analyseAttachment(attachment, context) {
  if (!attachment?.url) return null;
  const mime = attachment.mimeType || "";
  const rType = attachment.resourceType || "";

  if (rType === "video" || mime.startsWith("video/")) {
    return analyseVideo(attachment.url, attachment.publicId, {
      ...context,
      fileName: attachment.originalName,
    });
  }
  if (rType === "image" || mime.startsWith("image/")) {
    return analyseImage(attachment.url, {
      ...context,
      fileName: attachment.originalName,
    });
  }
  return analyseDocumentOrAudio(attachment.url, mime, {
    ...context,
    fileName: attachment.originalName,
  });
}

function combineResults(textResult, attachmentResult, fallbackContentType = "MESSAGE") {
  const results = [textResult, attachmentResult].filter(Boolean);
  if (results.length === 0) {
    return enforceDeliveryPolicy({
      contentType: fallbackContentType,
      analysisFailed: true,
      failureReason: "Empty content analysis.",
    });
  }
  if (results.length === 1) return results[0];

  const rank = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
  const primary = results.reduce((a, b) =>
    (rank[b.risk_level] || 0) > (rank[a.risk_level] || 0) || b.riskScore > a.riskScore ? b : a
  );
  const anyFailed = results.some((r) => r.status === "ANALYSIS_FAILED" || !r.analysis_complete);
  const anyHold = results.some((r) => r.delivery_action === "HOLD");
  const allDetections = results.flatMap((r) => r.detections || []);
  const allFlags = [...new Set(results.flatMap((r) => r.flags || []))];

  return enforceDeliveryPolicy({
    contentType: primary.content_type,
    preDetections: allDetections,
    analysisFailed: anyFailed,
    failureReason: anyFailed ? "Part of the message/attachment security scan failed." : "",
    llmResult: {
      status:                anyHold ? "PENDING_ADMIN_REVIEW" : "SAFE",
      risk_level:            primary.risk_level,
      riskScore:             Math.max(...results.map((r) => r.riskScore || 0)),
      confidence:            Math.min(...results.map((r) => r.confidence ?? 80)),
      flags:                 allFlags,
      detections:            allDetections,
      delivery_action:       anyHold ? "HOLD" : "ALLOW",
      admin_review_required: anyHold,
      analysis_complete:     !anyFailed,
      reason:                results.map((r) => r.reason).filter(Boolean).join(" | "),
      mediaAnalysis:         attachmentResult?.mediaAnalysis,
      videoTimestamps:       attachmentResult?.videoTimestamps || [],
      audioTranscript:       attachmentResult?.audioTranscript || "",
      rawResponse:           primary.rawResponse,
    },
  });
}

async function fetchRecentSenderContext({ isDM, userId, projectId, recipientId, currentMessageId }) {
  try {
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const Model = isDM ? getDirectMessageModel() : getMessageModel();
    const filter = {
      _id:       { $ne: currentMessageId },
      sender:    userId,
      createdAt: { $gte: since },
      deletedAt: null,
      text:      { $ne: "" },
    };
    if (isDM && recipientId) filter.recipient = recipientId;
    if (!isDM && projectId)  filter.project   = projectId;

    return await Model.find(filter)
      .select("text createdAt")
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();
  } catch {
    return [];
  }
}

async function fetchParticipantIdentityContext({ userId, projectId, recipientId }) {
  try {
    const User = getUserModel();
    const Project = getProjectModel();
    const knownNames = new Set();
    let senderName = "";

    const sender = userId ? await User.findById(userId).select("name").lean() : null;
    if (sender?.name) {
      senderName = sender.name;
      knownNames.add(sender.name);
    }

    if (recipientId) {
      const recipient = await User.findById(recipientId).select("name").lean();
      if (recipient?.name) knownNames.add(recipient.name);
    }

    if (projectId) {
      const project = await Project.findById(projectId)
        .populate("client", "name")
        .populate("developers", "name")
        .select("client developers")
        .lean();
      if (project?.client?.name) knownNames.add(project.client.name);
      for (const dev of project?.developers || []) {
        if (dev?.name) knownNames.add(dev.name);
      }
    }

    return { senderName, knownNames: [...knownNames] };
  } catch {
    return { senderName: "", knownNames: [] };
  }
}

/**
 * Pre-delivery security gate for project messages & direct messages.
 */
async function evaluateAndGateMessage(p) {
  const isDM = p.messageType === "direct_message";
  const Model = isDM ? getDirectMessageModel() : getMessageModel();
  const activityType = isDM ? "direct_message" : "project_message";
  const identityCtx = await fetchParticipantIdentityContext({
    userId:      p.userId,
    projectId:   p.projectId,
    recipientId: p.recipientId,
  });

  let textResult = null;
  let attachmentResult = null;

  if (p.text && p.text.trim().length > 0) {
    const recentMessages = await fetchRecentSenderContext({
      isDM,
      userId:           p.userId,
      projectId:        p.projectId,
      recipientId:      p.recipientId,
      currentMessageId: p.messageId,
    });

    textResult = await analyseMessage(p.text, {
      senderRole:     p.senderRole,
      senderName:     identityCtx.senderName,
      knownNames:     identityCtx.knownNames,
      messageType:    activityType,
      projectName:    p.projectName || "",
      recentMessages: recentMessages.reverse(),
    });
  }

  if (p.attachment?.url) {
    attachmentResult = await analyseAttachment(p.attachment, {
      uploaderRole:       p.senderRole,
      projectName:        p.projectName || "",
      projectDescription: p.projectDescription || "",
    });
  }

  let finalResult = combineResults(textResult, attachmentResult, "MESSAGE");

  // Pattern detection check across user's recent 1-hour history
  try {
    const pattern = await detectSuspiciousPatterns(p.userId, finalResult);
    if (pattern.isPatternSuspicious) {
      finalResult = enforceDeliveryPolicy({
        contentType: finalResult.content_type,
        preDetections: finalResult.detections,
        analysisFailed: finalResult.status === "ANALYSIS_FAILED",
        llmResult: {
          ...finalResult,
          riskScore:             Math.min(100, Math.max(finalResult.riskScore, pattern.patternScore)),
          risk_level:            pattern.patternScore >= 85 ? "CRITICAL" : pattern.patternScore >= 60 ? "HIGH" : finalResult.risk_level,
          flags:                 [...new Set([...(finalResult.flags || []), "unusual_pattern"])],
          delivery_action:       "HOLD",
          admin_review_required: true,
          status:                "PENDING_ADMIN_REVIEW",
          analysis_complete:     finalResult.analysis_complete,
          reason:                `${finalResult.reason} ${pattern.patternExplanation}`.trim(),
        },
      });
    }
  } catch { /* non-critical */ }

  const isSafe =
    finalResult.delivery_action === "ALLOW" &&
    finalResult.status === "SAFE" &&
    finalResult.analysis_complete === true &&
    finalResult.admin_review_required === false;

  const maskedText = p.text ? redactText(p.text, identityCtx.knownNames).slice(0, 500) : "";
  const encryptedRawText = !isSafe && p.text ? encryptText(p.text) : null;
  const redactedSuggestion = !isSafe && p.text ? redactText(p.text, identityCtx.knownNames) : null;

  // Save AIAnalysis record
  let doc = null;
  try {
    doc = await AIAnalysis.create({
      user:             p.userId,
      recipient:        p.recipientId || undefined,
      project:          p.projectId || undefined,
      activityId:       p.messageId,
      activityType,
      contentType:      attachmentResult ? (finalResult.content_type || "file").toLowerCase() : "text",
      contentStatus:    finalResult.status,
      contentSnapshot: {
        maskedText,
        fileUrl:  p.attachment?.url,
        fileName: p.attachment?.originalName,
        mimeType: p.attachment?.mimeType,
      },
      encryptedRawText,
      riskScore:        finalResult.riskScore,
      riskLevel:        finalResult.risk_level,
      riskCategory:     finalResult.riskCategory,
      confidence:       finalResult.confidence,
      aiExplanation:    finalResult.reason,
      detections:       finalResult.detections || [],
      flags:            finalResult.flags || ["none"],
      analysisComplete: finalResult.analysis_complete,
      deliveryAction:   finalResult.delivery_action,
      flaggedAt:        finalResult.flaggedAt,
      reviewDeadline:   finalResult.reviewDeadline,
      mediaAnalysis:    finalResult.mediaAnalysis,
      reviewStatus:     isSafe ? "auto_approved" : "pending",
      rawAiResponse:    finalResult.rawResponse,
    });
  } catch (err) {
    console.error("[Orchestrator] Save analysis error:", err.message);
  }

  if (doc) {
    await ActivityLog.create({
      action:     "ai_message_analysed",
      performedBy: p.userId,
      targetType: "AIAnalysis",
      targetId:   doc._id,
      aiDecision: {
        riskScore:    finalResult.riskScore,
        riskLevel:    finalResult.risk_level,
        riskCategory: finalResult.riskCategory,
        status:       finalResult.status,
        flags:        finalResult.flags,
      },
    }).catch(() => {});
  }

  try { await updateUserRiskHistory(p.userId, finalResult); } catch {}

  // CASE A: SAFE → Atomically unlock & deliver immediately
  if (isSafe) {
    const delivered = await Model.findOneAndUpdate(
      { _id: p.messageId, deliveredAt: null },
      {
        $set: {
          aiStatus:      "SAFE",
          isBlocked:     false,
          blockedReason: null,
          deliveredAt:   new Date(),
        },
      },
      { new: true }
    );
    if (delivered) {
      await emitSafeDelivery({
        io:          p.io,
        isDM,
        messageDoc:  delivered,
        projectId:   p.projectId,
        senderId:    p.userId,
        recipientId: p.recipientId,
      });
    }
    return finalResult;
  }

  // CASE B: SUSPICIOUS / SENSITIVE / FAILED → Hold & queue for 24h admin review
  await Model.findByIdAndUpdate(p.messageId, {
    $set: {
      aiStatus:           finalResult.status,
      isBlocked:          true,
      blockedReason:      finalResult.reason?.slice(0, 300) || "Held for security review",
      redactedSuggestion: redactedSuggestion,
    },
  });

  if (doc) {
    const alert = await notifyAdmin({
      io:             p.io,
      analysisDoc:    doc,
      analysisResult: finalResult,
      userId:         p.userId,
      senderRole:     p.senderRole,
      recipientId:    p.recipientId,
      recipientRole:  p.recipientRole,
      projectId:      p.projectId,
      activityType,
      contentSnapshot: {
        maskedText,
        fileUrl:  p.attachment?.url,
        fileName: p.attachment?.originalName,
        mimeType: p.attachment?.mimeType,
      },
      rawText:     p.text,
      messageId:   p.messageId,
      messageType: activityType,
    });

    if (alert) {
      await Model.findByIdAndUpdate(p.messageId, { blockedAlertId: alert._id }).catch(() => {});
    }
  }

  await notifySenderHeld({
    io:                 p.io,
    userId:             p.userId,
    projectId:          p.projectId,
    isDM,
    messageId:          p.messageId,
    status:             finalResult.status,
    reason:             finalResult.reason,
    redactedSuggestion,
    detections:         finalResult.detections,
  });

  return finalResult;
}

/**
 * Standalone upload security scan (images, screenshots, videos, screen recordings, PDFs, audio).
 */
async function analyseUploadAsync(p) {
  const mime = p.mimeType || "";
  const isVideo = p.resourceType === "video" || mime.startsWith("video/");
  const isImage = p.resourceType === "image" || mime.startsWith("image/");
  const isAudio = mime.startsWith("audio/");

  let activityType = "document_upload";
  let contentType = "document";
  if (isVideo) {
    const isScreen = /screen|record|capture|demo/i.test(p.originalName || "");
    activityType = isScreen ? "screen_recording" : "video_upload";
    contentType = isScreen ? "screen_recording" : "video";
  } else if (isImage) {
    const isScreen = /screenshot|screen|capture|snip/i.test(p.originalName || "");
    activityType = isScreen ? "screenshot_upload" : "image_upload";
    contentType = isScreen ? "screenshot" : "image";
  } else if (isAudio) {
    activityType = "audio_upload";
    contentType = "audio";
  }

  const result = await analyseAttachment(
    {
      url:          p.fileUrl,
      publicId:     p.publicId,
      resourceType: p.resourceType,
      mimeType:     p.mimeType,
      originalName: p.originalName,
    },
    {
      uploaderRole:       p.uploaderRole,
      projectName:        p.projectName,
      projectDescription: p.projectDescription,
    }
  );

  const isSafe =
    result.delivery_action === "ALLOW" &&
    result.status === "SAFE" &&
    result.analysis_complete === true;

  const doc = await AIAnalysis.create({
    user:             p.userId,
    project:          p.projectId || undefined,
    activityType,
    contentType,
    contentStatus:    result.status,
    contentSnapshot:  { fileUrl: p.fileUrl, fileName: p.originalName, mimeType: p.mimeType },
    riskScore:        result.riskScore,
    riskLevel:        result.risk_level,
    riskCategory:     result.riskCategory,
    confidence:       result.confidence,
    aiExplanation:    result.reason,
    detections:       result.detections || [],
    flags:            result.flags || ["none"],
    analysisComplete: result.analysis_complete,
    deliveryAction:   result.delivery_action,
    flaggedAt:        result.flaggedAt,
    reviewDeadline:   result.reviewDeadline,
    mediaAnalysis:    result.mediaAnalysis,
    reviewStatus:     isSafe ? "auto_approved" : "pending",
    rawAiResponse:    result.rawResponse,
  });

  await ActivityLog.create({
    action:      "ai_upload_analysed",
    performedBy: p.userId,
    targetType:  "Upload",
    targetId:    doc._id,
    details:     { riskScore: result.riskScore, status: result.status, fileName: p.originalName },
  }).catch(() => {});

  try { await updateUserRiskHistory(p.userId, result); } catch {}

  if (!isSafe) {
    await notifyAdmin({
      io:             p.io,
      analysisDoc:    doc,
      analysisResult: result,
      userId:         p.userId,
      senderRole:     p.uploaderRole,
      projectId:      p.projectId,
      activityType,
      contentSnapshot: { fileUrl: p.fileUrl, fileName: p.originalName, mimeType: p.mimeType },
    });
  }

  return result;
}

module.exports = {
  evaluateAndGateMessage,
  analyseUploadAsync,
  emitSafeDelivery,
  anonymiseForRole,
};
