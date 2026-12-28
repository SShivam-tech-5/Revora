const mongoose = require("mongoose");

const projectSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true, maxlength: 150 },
  description: { type: String, trim: true },
  client:      { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  developers:  [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  // One developer designated as the lead — they can assign work to the rest
  leadDeveloper: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  status: {
    type: String,
    enum: ["planning", "design", "development", "testing", "staging", "live", "completed"],
    default: "planning",
    index: true
  },
  progress: { type: Number, min: 0, max: 100, default: 0 },
  deadline: Date,
  tags: [String]
}, { timestamps: true });

projectSchema.index({ client: 1, status: 1 });
projectSchema.index({ developers: 1, status: 1 });

module.exports = mongoose.model("Project", projectSchema);
