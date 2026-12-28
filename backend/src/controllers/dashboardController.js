const Project      = require("../models/Project");
const Task         = require("../models/Task");
const Feedback     = require("../models/Feedback");
const User         = require("../models/User");
const Notification = require("../models/Notification");
const ApiError     = require("../utils/apiError");

async function adminDashboard(req, res) {
  const projects = await Project.countDocuments();
  const tasks = await Task.countDocuments({ status: { $ne: "done" } });
  const feedback = await Feedback.countDocuments({ status: "open" });

  const User = require("../models/User");
  const [activeClients, activeDevelopers, activeAdmins, users] = await Promise.all([
    User.countDocuments({ role: "client",    isActive: true }),
    User.countDocuments({ role: "developer", isActive: true }),
    User.countDocuments({ role: "admin",     isActive: true }),
    User.countDocuments(),
  ]);

  res.json({ success: true, data: { projects, pendingTasks: tasks, openFeedback: feedback, users, activeClients, activeDevelopers, activeAdmins } });
}

async function developerDashboard(req, res) {
  const projects = await Project.find({ developers: req.user._id })
    .select("_id name status progress deadline")
    .sort({ updatedAt: -1 });

  const projectIds = projects.map(p => p._id);

  const [totalTasks, pendingTasks, completedTasks, openFeedback] = await Promise.all([
    Task.countDocuments({ project: { $in: projectIds }, assignedTo: req.user._id }),
    Task.countDocuments({ project: { $in: projectIds }, assignedTo: req.user._id, status: { $ne: "done" } }),
    Task.countDocuments({ project: { $in: projectIds }, assignedTo: req.user._id, status: "done" }),
    Feedback.countDocuments({ project: { $in: projectIds }, status: "open" })
  ]);

  res.json({
    success: true,
    data: {
      projectCount: projects.length,
      totalTasks,
      pendingTasks,
      completedTasks,
      openFeedback,
      projects
    }
  });
}

async function clientDashboard(req, res) {
  const projects = await Project.find({ client: req.user._id })
    .select("_id name status progress deadline developers")
    .populate("developers", "name publicUserId")
    .sort({ updatedAt: -1 });

  const ids = projects.map(p => p._id);

  const [tasks, openFeedback] = await Promise.all([
    Task.countDocuments({ project: { $in: ids } }),
    Feedback.countDocuments({ project: { $in: ids }, status: "open" })
  ]);

  res.json({
    success: true,
    data: {
      projectCount: projects.length,
      tasks,
      openFeedback,
      projects
    }
  });
}

async function contactAdmin(req, res) {
  const { subject, message } = req.body;
  if (!message || !message.trim()) throw new ApiError(400, "Message cannot be empty");

  // Find all active admins
  const admins = await User.find({ role: "admin", isActive: true }).select("_id");
  if (!admins.length) throw new ApiError(503, "No admins available right now. Please try later.");

  const client = req.user;
  const notifMessage = `📨 Message from client ${client.name} (${client.publicUserId})${subject ? ` — "${subject}"` : ""}: ${message.trim()}`;

  // Create a notification for every admin in parallel
  await Promise.all(
    admins.map((admin) =>
      Notification.create({
        recipient: admin._id,
        type:      "client_message",
        message:   notifMessage,
      })
    )
  );

  res.json({ success: true, message: "Your message has been sent to the admin team." });
}

module.exports = { adminDashboard, developerDashboard, clientDashboard, contactAdmin };
