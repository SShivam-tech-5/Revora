const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema({
  project:  { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  sender:   { type: mongoose.Schema.Types.ObjectId, ref: "User",    required: true },
  text:     { type: String, trim: true, maxlength: 5000, default: "" },
  attachment: {
    url: String, publicId: String, resourceType: String, originalName: String, mimeType: String
  },
  deletedAt: { type: Date, default: null },
  // AI moderation & delivery gate (Section 8 & 15)
  aiStatus: {
    type: String,
    enum: [
      "PROCESSING", "SAFE", "PENDING_ADMIN_REVIEW", "APPROVED", "REJECTED",
      "OVERDUE", "REDACTION_REQUIRED", "REUPLOAD_REQUIRED", "ANALYSIS_FAILED"
    ],
    default: "PROCESSING",
    index: true
  },
  isBlocked:          { type: Boolean, default: true, index: true },
  blockedReason:      { type: String,  default: null },
  blockedAlertId:     { type: mongoose.Schema.Types.ObjectId, ref: "SecurityAlert", default: null },
  redactedSuggestion: { type: String,  default: null },
  deliveredAt:        { type: Date,    default: null },
}, { timestamps: true });

messageSchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema);
