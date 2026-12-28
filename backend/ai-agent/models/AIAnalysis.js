// Uses backend's mongoose so models share the same connection & singleton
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

const aiAnalysisSchema = new mongoose.Schema(
  {
    user: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      "User",
      required: true,
      index:    true
    },
    recipient: {
      type:  mongoose.Schema.Types.ObjectId,
      ref:   "User",
      index: true
    },
    project: {
      type:  mongoose.Schema.Types.ObjectId,
      ref:   "Project",
      index: true
    },
    // Original content's _id (Message, DirectMessage, etc.)
    activityId: { type: mongoose.Schema.Types.ObjectId, index: true },

    activityType: {
      type:     String,
      enum:     [
        "project_message", "direct_message", "image_upload", "screenshot_upload",
        "video_upload", "screen_recording", "document_upload", "audio_upload",
        "file_upload", "url_link"
      ],
      required: true,
      index:    true
    },
    contentType: {
      type:     String,
      enum:     ["text", "image", "screenshot", "video", "screen_recording", "document", "audio", "file", "link"],
      required: true
    },
    // Structured policy status (Section 15)
    contentStatus: {
      type: String,
      enum: [
        "PROCESSING", "SAFE", "PENDING_ADMIN_REVIEW", "APPROVED",
        "REJECTED", "OVERDUE", "REDACTION_REQUIRED", "REUPLOAD_REQUIRED", "ANALYSIS_FAILED"
      ],
      default: "PROCESSING",
      index: true
    },
    // Masked snapshot of the content (raw sensitive text encrypted separately while pending)
    contentSnapshot: {
      maskedText: String,
      fileUrl:    String,
      fileName:   String,
      fileSize:   Number,
      mimeType:   String
    },
    encryptedRawText: { type: String, select: false },

    riskScore:    { type: Number, min: 0, max: 100, required: true, index: true },
    riskLevel:    { type: String, enum: ["LOW", "MEDIUM", "HIGH", "CRITICAL"], default: "LOW", index: true },
    riskCategory: { type: String, enum: ["low", "medium", "high", "critical"], required: true, index: true },
    confidence:   { type: Number, min: 0, max: 100, default: 80 },
    aiExplanation:{ type: String, required: true },

    detections:       { type: [detectionSchema], default: [] },
    flags:            { type: [String], default: [] },
    analysisComplete: { type: Boolean, default: true },
    deliveryAction:   { type: String, enum: ["ALLOW", "HOLD"], default: "HOLD" },
    flaggedAt:        { type: Date, default: null },
    reviewDeadline:   { type: Date, default: null, index: true },

    // Only populated for image / video / audio / document analyses
    mediaAnalysis: {
      relevanceScore:       Number,
      contentDescription:   String,
      suspiciousElements:  [String],
      videoFramesAnalysed:  Number,
      videoTimestamps:     [
        {
          timestamp:   String,
          category:    String,
          maskedValue: String,
          description: String,
        }
      ],
      audioTranscript:     String,
    },

    // Legacy & canonical review state
    reviewStatus:  { type: String, enum: ["pending", "reviewed", "auto_approved"], default: "pending", index: true },
    adminDecision: {
      type: String,
      enum: ["approved", "rejected", "redaction_requested", "reupload_requested", "escalated", "false_positive", "dismissed", null],
      default: null
    },
    adminId:       { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    adminNote:     String,
    reviewedAt:    Date,
    // Raw Gemini response — excluded from normal queries for performance
    rawAiResponse: { type: mongoose.Schema.Types.Mixed, select: false }
  },
  { timestamps: true }
);

aiAnalysisSchema.index({ user: 1, riskCategory: 1, createdAt: -1 });
aiAnalysisSchema.index({ project: 1, createdAt: -1 });
aiAnalysisSchema.index({ riskScore: -1, reviewStatus: 1 });
aiAnalysisSchema.index({ contentStatus: 1, reviewDeadline: 1 });

module.exports = mongoose.model("AIAnalysis", aiAnalysisSchema);
