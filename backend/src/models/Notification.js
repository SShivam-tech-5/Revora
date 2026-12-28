const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    recipient:        { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type:             { type: String, required: true, index: true },
    title:            { type: String, default: null },
    message:          { type: String, required: true },
    project:          { type: mongoose.Schema.Types.ObjectId, ref: "Project", default: null },
    relatedMessageId: { type: String, default: null, index: true },
    reason:           { type: String, default: null },
    read:             { type: Boolean, default: false, index: true },
    deliveryStatus:   {
      type:    String,
      enum:    ["pending", "delivered", "failed"],
      default: "pending",
      index:   true,
    },
    deliveryAttempts:  { type: Number, default: 0 },
    lastDeliveryError: { type: String, default: null },
    deliveredAt:       { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON:     { virtuals: true },
    toObject:   { virtuals: true },
  }
);

// Canonical Feature 2D aliases
notificationSchema.virtual("userId").get(function () {
  return this.recipient;
});
notificationSchema.virtual("projectId").get(function () {
  return this.project?._id || this.project || null;
});
notificationSchema.virtual("isRead").get(function () {
  return this.read;
});

notificationSchema.index({ recipient: 1, read: 1, createdAt: -1 });
notificationSchema.index(
  { recipient: 1, type: 1, relatedMessageId: 1 },
  {
    unique: true,
    partialFilterExpression: { relatedMessageId: { $type: "string" } },
  }
);

module.exports = mongoose.model("Notification", notificationSchema);
