const mongoose = require("mongoose");

const reactivationRequestSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  publicUserId: { type: String, required: true },
  reason: { type: String, trim: true, maxlength: 1000 },
  status: {
    type: String,
    enum: ["pending", "approved", "rejected"],
    default: "pending",
    index: true
  },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  reviewedAt: Date
}, { timestamps: true });

reactivationRequestSchema.index({ user: 1, status: 1 });

module.exports = mongoose.model("ReactivationRequest", reactivationRequestSchema);
