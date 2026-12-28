const mongoose = require("mongoose");

const detectionSchema = new mongoose.Schema(
  {
    category:     { type: String, required: true },
    masked_value: { type: String, default: "[REDACTED]" },
    location:     { type: String, default: "Content body" },
    timestamp:    { type: String, default: null },
  },
  { _id: false }
);

const securityAlertSchema = new mongoose.Schema(
  {
    // The user who triggered the alert
    user: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "User",
      required: true,
      index:    true
    },
    senderRole:    { type: String },
    recipient: {
      type:  mongoose.Schema.Types.ObjectId,
      ref:   "User",
      index: true
    },
    recipientRole: { type: String },
    project: {
      type:  mongoose.Schema.Types.ObjectId,
      ref:   "Project",
      index: true
    },
    // Link to full analysis detail
    aiAnalysis: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "AIAnalysis",
      required: true
    },
    activityType: {
      type:     String,
      enum:     [
        "project_message", "direct_message", "image_upload", "screenshot_upload",
        "video_upload", "screen_recording", "document_upload", "audio_upload",
        "file_upload", "url_link"
      ],
      required: true
    },
    contentType:  { type: String, default: "MESSAGE" },
    riskLevel:    { type: String, enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"], default: "MEDIUM", index: true },
    severity:     { type: String, enum: ["low", "medium", "high", "critical"], required: true, index: true },
    riskScore:    { type: Number, min: 0, max: 100, required: true },
    confidence:   { type: Number, min: 0, max: 100, default: 80 },
    // Short human-readable title shown in admin dashboard
    alertTitle:   { type: String, required: true },
    aiExplanation:{ type: String, required: true },
    flags:        [String],
    detections:   { type: [detectionSchema], default: [] },
    videoTimestamps: [
      {
        timestamp:   String,
        category:    String,
        maskedValue: String,
        description: String,
      }
    ],
    // Masked preview + encrypted pending text (wiped upon REJECTED)
    contentSnapshot: {
      maskedText:  String,
      fileUrl:     String,
      fileName:    String,
      mimeType:    String,
      messageId:   String,
      messageType: String,
      projectId:   String,
    },
    encryptedRawText:   { type: String, select: false },
    redactedSuggestion: { type: String, default: null },

    // Canonical review status (Section 15) + legacy values for compatibility
    status: {
      type: String,
      enum: [
        "PROCESSING", "SAFE", "PENDING_ADMIN_REVIEW", "APPROVED", "REJECTED",
        "OVERDUE", "REDACTION_REQUIRED", "REUPLOAD_REQUIRED", "ANALYSIS_FAILED",
        "pending", "approved", "dismissed", "escalated"
      ],
      default: "PENDING_ADMIN_REVIEW",
      index: true
    },

    // 24-hour review policy (Section 9)
    flaggedAt:      { type: Date, default: Date.now, index: true },
    reviewDeadline: { type: Date, index: true },
    reminderSent:   { type: Boolean, default: false },
    isOverdue:      { type: Boolean, default: false, index: true },
    overdueAt:      { type: Date, default: null },

    // Admin review metadata
    reviewedBy:    { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    adminNote:     String,
    reviewedAt:    Date,
    escalated:     { type: Boolean, default: false },
    escalatedAt:   Date,
    falsePositive: { type: Boolean, default: false },
    deliveredAt:   { type: Date, default: null },
    notificationSent: { type: Boolean, default: false }
  },
  { timestamps: true }
);

securityAlertSchema.index({ status: 1, severity: 1, createdAt: -1 });
securityAlertSchema.index({ user: 1, createdAt: -1 });
securityAlertSchema.index({ status: 1, reviewDeadline: 1 });

module.exports = mongoose.model("SecurityAlert", securityAlertSchema);
