const mongoose = require("mongoose");

const invitationSchema = new mongoose.Schema(
  {
    email:          { type: String, required: true, lowercase: true, trim: true, index: true },
    role:           { type: String, enum: ["developer"], default: "developer" },
    project:        { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null, index: true },
    tokenHash:      { type: String, required: true, unique: true, select: false },
    invitedBy:      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    isExistingUser: { type: Boolean, default: false },
    acceptedBy:     { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    expiresAt:      { type: Date, required: true },
    acceptedAt:     { type: Date, default: null },
    revokedAt:      { type: Date, default: null },
    emailStatus:    { type: String, enum: ["pending", "sent", "failed"], default: "pending" },
    emailError:     { type: String, default: null },
    lastSentAt:     { type: Date, default: null },
  },
  { timestamps: true }
);

// Keep expired records visible in Admin Invitation Management (auto-purge only 90 days after expiry)
invitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
invitationSchema.index({ email: 1, project: 1, createdAt: -1 });

module.exports = mongoose.model("Invitation", invitationSchema);
