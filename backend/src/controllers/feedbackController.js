const Feedback = require("../models/Feedback");
const Project = require("../models/Project");
const ApiError = require("../utils/apiError");
const { assertProjectAccess } = require("../utils/projectAccess");
const { logActivity } = require("../services/activityService");
const { notify, sendProjectEmailNotifications } = require("../services/notificationService");

async function createFeedback(req, res) {
  const { project, task, message, attachments } = req.body;

  if (!message?.trim() && !(Array.isArray(attachments) && attachments.length)) {
    throw new ApiError(400, "Feedback needs a message or an attachment");
  }

  const p = await Project.findById(project);
  if (!p) throw new ApiError(404, "Project not found");

  assertProjectAccess(p, req.user);

  const feedback = await Feedback.create({
    project,
    task,
    message,
    author: req.user._id,
    attachments: Array.isArray(attachments) ? attachments : []
  });

  await logActivity(project, req.user._id, "Feedback added", {
    feedbackId: feedback._id
  });

  const io = req.app.get("io");

  if (io) {
    const recipients = req.user.role === "client"
      ? p.developers
      : [p.client];

    for (const recipient of recipients) {
      await notify(
        io,
        recipient,
        "feedback",
        "New project feedback received",
        project
      );
    }
  }

  setImmediate(() => {
    const emailRecipients = req.user.role === "client" ? p.developers : [p.client];
    sendProjectEmailNotifications({
      projectId:     project,
      title:         "New Project Feedback Posted",
      summary:       `New feedback was added to project "${p.name}". Open Revora to review and respond.`,
      recipientIds:  emailRecipients,
      excludeUserId: req.user._id,
    }).catch(() => {});
  });

  res.status(201).json({ success: true, data: feedback });
}

async function listFeedback(req, res) {
  const project = await Project.findById(req.params.projectId);
  if (!project) throw new ApiError(404, "Project not found");

  assertProjectAccess(project, req.user);

  const feedback = await Feedback.find({ project: project._id })
    .populate("author", "name role publicUserId")
    .sort({ createdAt: -1 });

  res.json({ success: true, data: feedback });
}

async function resolveFeedback(req, res) {
  const feedback = await Feedback.findById(req.params.id);
  if (!feedback) throw new ApiError(404, "Feedback not found");

  const project = await Project.findById(feedback.project);
  assertProjectAccess(project, req.user, {
    allowClient: false,
    allowDeveloper: true
  });

  feedback.status = "resolved";
  await feedback.save();

  await logActivity(project._id, req.user._id, "Feedback resolved", {
    feedbackId: feedback._id
  });

  res.json({ success: true, data: feedback });
}

async function decision(req, res) {
  const { decision } = req.body;

  if (!["approved", "rejected"].includes(decision)) {
    throw new ApiError(400, "Decision must be approved or rejected");
  }

  const feedback = await Feedback.findById(req.params.id);
  if (!feedback) throw new ApiError(404, "Feedback not found");

  const project = await Project.findById(feedback.project);
  if (!project.client.equals(req.user._id)) {
    throw new ApiError(403, "Only the project client can approve or reject");
  }

  feedback.decision = decision;
  await feedback.save();

  await logActivity(project._id, req.user._id, `Feedback ${decision}`, {
    feedbackId: feedback._id
  });

  res.json({ success: true, data: feedback });
}

module.exports = { createFeedback, listFeedback, resolveFeedback, decision };
