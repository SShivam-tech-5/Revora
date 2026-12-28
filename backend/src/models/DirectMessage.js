const mongoose = require("mongoose");

const directMessageSchema = new mongoose.Schema({
  sender:    { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  text:      { type: String, default: "" },
  attachment: {
    url: String, publicId: String, resourceType: String, originalName: String, mimeType: String
  },
  read:      { type: Boolean, default: false },
  deletedAt: { type: Date,    default: null },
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

directMessageSchema.index({ sender: 1, recipient: 1, createdAt: -1 });

module.exports = mongoose.model("DirectMessage", directMessageSchema);
