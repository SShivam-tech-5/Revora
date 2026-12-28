const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 200 },
  description: { type: String, trim: true },
  assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  status: {
    type: String,
    enum: ["todo", "in_progress", "review", "done"],
    default: "todo",
    index: true
  },
  priority: {
    type: String,
    enum: ["low", "medium", "high", "urgent"],
    default: "medium"
  },
  dueDate: Date,
  attachments: [{
    url: String,
    publicId: String,
    resourceType: String,
    originalName: String
  }]
}, { timestamps: true });

taskSchema.index({ project: 1, assignedTo: 1, status: 1 });

module.exports = mongoose.model("Task", taskSchema);
