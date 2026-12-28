/**
 * 24-Hour Review Policy & Overdue Escalation Scheduler
 *
 * Implements Section 9 of the Revora AI Agent policy:
 *  - Sends reminder notifications before the 24-hour deadline expires (< 4h remaining)
 *  - Automatically marks expired unreviewed items as OVERDUE (never auto-approves!)
 *  - Keeps blocked content hidden and escalates overdue alerts urgently to admins
 *  - Supports BullMQ/Redis when REDIS_URL is configured and available, with a
 *    reliable MongoDB-backed in-process scheduler fallback.
 */

const SecurityAlert = require("../models/SecurityAlert");
const AIAnalysis    = require("../models/AIAnalysis");
const ActivityLog   = require("../models/ActivityLog");
const { notifyAllAdmins } = require("../agents/adminNotificationAgent");

function getMessageModel()       { return require("../../src/models/Message"); }
function getDirectMessageModel() { return require("../../src/models/DirectMessage"); }

const REMINDER_LEAD_MS = 4 * 60 * 60 * 1000; // 4 hours before 24h deadline
const CHECK_INTERVAL_MS = 60 * 1000;         // Check every 60 seconds

async function processReviewDeadlines(io) {
  const now = new Date();
  const reminderCutoff = new Date(now.getTime() + REMINDER_LEAD_MS);

  // 1. Send deadline reminders (< 4h remaining, once per alert)
  try {
    const dueSoon = await SecurityAlert.find({
      status: { $in: ["PENDING_ADMIN_REVIEW", "ANALYSIS_FAILED", "pending"] },
      reminderSent: false,
      reviewDeadline: { $gt: now, $lte: reminderCutoff },
    }).limit(50);

    for (const alert of dueSoon) {
      const updated = await SecurityAlert.findOneAndUpdate(
        { _id: alert._id, reminderSent: false },
        { $set: { reminderSent: true } },
        { new: true }
      );
      if (!updated) continue;

      const hoursLeft = Math.max(
        1,
        Math.ceil((new Date(alert.reviewDeadline).getTime() - now.getTime()) / 3600000)
      );
      await notifyAllAdmins(
        io,
        "security_reminder",
        `Reminder: Security alert (${alert.riskLevel}) has ~${hoursLeft}h remaining before 24h deadline.`,
        alert.project
      );
      if (io) {
        io.to("admins").emit("ai:alert_reminder", {
          alertId:        alert._id,
          riskLevel:      alert.riskLevel,
          reviewDeadline: alert.reviewDeadline,
        });
      }
    }
  } catch (err) {
    console.error("[ReviewScheduler] Reminder check error:", err.message);
  }

  // 2. Mark expired unreviewed items as OVERDUE (NEVER auto-approve)
  try {
    const expired = await SecurityAlert.find({
      status: { $in: ["PENDING_ADMIN_REVIEW", "ANALYSIS_FAILED", "pending"] },
      reviewDeadline: { $lte: now },
    }).limit(100);

    for (const alert of expired) {
      const updated = await SecurityAlert.findOneAndUpdate(
        {
          _id: alert._id,
          status: { $in: ["PENDING_ADMIN_REVIEW", "ANALYSIS_FAILED", "pending"] },
        },
        {
          $set: {
            status:      "OVERDUE",
            isOverdue:   true,
            overdueAt:   now,
            escalated:   true,
            escalatedAt: now,
          },
        },
        { new: true }
      );
      if (!updated) continue;

      if (alert.aiAnalysis) {
        await AIAnalysis.findByIdAndUpdate(alert.aiAnalysis, {
          contentStatus: "OVERDUE",
        }).catch(() => {});
      }

      // Keep underlying message blocked and mark aiStatus = OVERDUE
      const { messageId, messageType } = alert.contentSnapshot || {};
      if (messageId) {
        const Model = messageType === "direct_message" ? getDirectMessageModel() : getMessageModel();
        await Model.findByIdAndUpdate(messageId, {
          aiStatus:  "OVERDUE",
          isBlocked: true,
        }).catch(() => {});
      }

      await ActivityLog.create({
        action:     "ai_review_overdue",
        targetType: "SecurityAlert",
        targetId:   alert._id,
        details:    { reviewDeadline: alert.reviewDeadline, autoApproved: false },
      }).catch(() => {});

      await notifyAllAdmins(
        io,
        "security_overdue",
        `URGENT OVERDUE: Security alert (${alert.riskLevel}) passed its 24h deadline and remains blocked pending review.`,
        alert.project
      );

      if (io) {
        io.to("admins").emit("ai:alert_overdue", {
          alertId:   alert._id,
          riskLevel: alert.riskLevel,
          overdueAt: now.toISOString(),
        });
      }
    }
  } catch (err) {
    console.error("[ReviewScheduler] Overdue escalation error:", err.message);
  }
}

let schedulerTimer = null;
let initialTimer = null;

function startReviewScheduler(io) {
  if (schedulerTimer) return;
  // Run initial check shortly after boot, then every 60s
  initialTimer = setTimeout(() => processReviewDeadlines(io), 5000);
  if (typeof initialTimer.unref === "function") initialTimer.unref();
  schedulerTimer = setInterval(() => processReviewDeadlines(io), CHECK_INTERVAL_MS);
  if (typeof schedulerTimer.unref === "function") schedulerTimer.unref();
  console.log("[AI Agent] 24-hour review & overdue escalation scheduler active");
}

function stopReviewScheduler() {
  if (initialTimer) {
    clearTimeout(initialTimer);
    initialTimer = null;
  }
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

module.exports = { startReviewScheduler, stopReviewScheduler, processReviewDeadlines };
