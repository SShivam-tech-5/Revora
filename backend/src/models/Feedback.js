const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  task: { type: mongoose.Schema.Types.ObjectId, ref: "Task" },
  author: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  message: { type: String, trim: true, maxlength: 5000, default: "" },
  status: { type: String, enum: ["open", "resolved"], default: "open", index: true },
  decision: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
  attachments: [{
    url: String,
    publicId: String,
    resourceType: String,
    originalName: String
  }]
}, { timestamps: true });

module.exports = mongoose.model("Feedback", feedbackSchema);
