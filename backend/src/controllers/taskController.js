const Task    = require("../models/Task");
const Project = require("../models/Project");
const User    = require("../models/User");
const ApiError = require("../utils/apiError");
const { assertProjectAccess } = require("../utils/projectAccess");
const { logActivity }         = require("../services/activityService");
const { notify, sendProjectEmailNotifications } = require("../services/notificationService");

/** Can this user create tasks and assign them to other developers? */
function isLeadOrAdmin(project, userId, userRole) {
  if (userRole === "admin") return true;
  return project.leadDeveloper && project.leadDeveloper.equals
    ? project.leadDeveloper.equals(userId)
    : String(project.leadDeveloper) === String(userId);
}

async function createTask(req, res) {
  const { project: projectId, title, description, assignedTo, priority, dueDate, attachments } = req.body;

  const p = await Project.findById(projectId);
  if (!p) throw new ApiError(404, "Project not found");

  const userId   = req.user._id;
  const userRole = req.user.role;

  // Who can create tasks?
  // - Admin → always
  // - Lead developer → can assign to any dev on the team
  // - Regular developer → can only create tasks assigned to themselves
  const canAssignOthers = isLeadOrAdmin(p, userId, userRole);

  if (userRole === "developer") {
    const isOnTeam = p.developers.some(id => id.equals(userId));
    if (!isOnTeam) throw new ApiError(403, "You are not a member of this project");

    if (!canAssignOthers) {
      // Regular dev — force assignedTo = themselves
      req.body.assignedTo = userId.toString();
    }
  }

  const finalAssignedTo = req.body.assignedTo || assignedTo;

  if (!p.developers.some(id => id.equals(finalAssignedTo))) {
    throw new ApiError(400, "Task can only be assigned to a developer in this project team");
  }

  const developer = await User.findOne({ _id: finalAssignedTo, role: "developer", isActive: true });
  if (!developer) throw new ApiError(400, "Assigned user must be an active developer");

  const task = await Task.create({
    project: projectId,
    title,
    description,
    assignedTo: finalAssignedTo,
    priority,
    dueDate,
    createdBy: userId,
    attachments: Array.isArray(attachments) ? attachments : []
  });

  await logActivity(projectId, userId, "Task created", { taskId: task._id, title, assignedTo: finalAssignedTo });

  const io = req.app.get("io");
  if (io && String(finalAssignedTo) !== String(userId)) {
    await notify(io, finalAssignedTo, "task_assigned", `You were assigned task: ${title}`, projectId);
  }
  if (String(finalAssignedTo) !== String(userId)) {
    setImmediate(() => {
      sendProjectEmailNotifications({
        projectId,
        title:         "New Task Assigned",
        summary:       `You were assigned task "${title}" (Priority: ${priority || "medium"}).`,
        recipientIds:  [finalAssignedTo],
        excludeUserId: userId,
      }).catch(() => {});
    });
  }

  res.status(201).json({ success: true, data: task });
}

async function listTasks(req, res) {
  const project = await Project.findById(req.params.projectId);
  if (!project) throw new ApiError(404, "Project not found");
  assertProjectAccess(project, req.user);

  const filter = { project: project._id };
  if (req.query.status)     filter.status     = req.query.status;
  if (req.query.assignedTo) filter.assignedTo = req.query.assignedTo;

  const tasks = await Task.find(filter)
    .populate("assignedTo", "name email publicUserId")
    .populate("createdBy",  "name email publicUserId")
    .sort({ createdAt: -1 });

  res.json({ success: true, data: tasks });
}

async function updateTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, "Task not found");

  const project  = await Project.findById(task.project);
  const userId   = req.user._id;
  const userRole = req.user.role;

  assertProjectAccess(project, req.user);

  if (userRole === "developer") {
    const canManage = isLeadOrAdmin(project, userId, userRole);
    if (!canManage && !task.assignedTo.equals(userId)) {
      throw new ApiError(403, "You can only update tasks assigned to you");
    }
    // Regular devs cannot reassign tasks
    if (!canManage && req.body.assignedTo !== undefined) {
      throw new ApiError(403, "Only the lead developer or admin can reassign tasks");
    }
  }

  if (req.body.assignedTo !== undefined) {
    if (!project.developers.some(id => id.equals(req.body.assignedTo))) {
      throw new ApiError(400, "Assigned developer must belong to this project");
    }
  }

  const allowed = ["title", "description", "assignedTo", "status", "priority", "dueDate", "attachments"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) task[key] = req.body[key];
  }

  await task.save();
  await logActivity(task.project, userId, "Task updated", { taskId: task._id, changes: req.body });
  res.json({ success: true, data: task });
}

async function deleteTask(req, res) {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, "Task not found");

  const project = await Project.findById(task.project);
  assertProjectAccess(project, req.user, { allowClient: false, allowDeveloper: false });

  await task.deleteOne();
  await logActivity(project._id, req.user._id, "Task deleted", { taskId: task._id });
  res.json({ success: true, message: "Task deleted" });
}

module.exports = { createTask, listTasks, updateTask, deleteTask };
