const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema(
  {
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    action:      { type: String, required: true, index: true },
    targetType:  {
      type:  String,
      enum:  ["AIAnalysis", "SecurityAlert", "User", "Message", "DirectMessage", "Upload", "Notification", "Invitation"],
      index: true
    },
    targetId:    { type: mongoose.Schema.Types.ObjectId, index: true },
    details:     { type: mongoose.Schema.Types.Mixed },
    // Snapshot of the AI decision at time of action (masked only)
    aiDecision: {
      riskScore:    Number,
      riskLevel:    String,
      riskCategory: String,
      status:       String,
      flags:        [String]
    },
    // Admin's action (if this log is about a review)
    adminDecision: {
      action: String,
      note:   String
    }
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });
activityLogSchema.index({ action: 1, createdAt: -1 });

module.exports = mongoose.model("ActivityLog", activityLogSchema);
