const Project = require("../models/Project");
const User    = require("../models/User");
const Task    = require("../models/Task");
const Message = require("../models/Message");
const ApiError = require("../utils/apiError");
const { assertProjectAccess } = require("../utils/projectAccess");
const { logActivity }         = require("../services/activityService");
const { sendProjectEmailNotifications } = require("../services/notificationService");

// ── Helpers ────────────────────────────────────────────────────────────────────

async function validateTeam(clientId, developerIds) {
  if (!Array.isArray(developerIds) || developerIds.length < 1 || developerIds.length > 12) {
    throw new ApiError(400, "A project team must contain between 1 and 12 developers");
  }
  const uniqueIds = [...new Set(developerIds.map(String))];
  if (uniqueIds.length !== developerIds.length) {
    throw new ApiError(400, "Duplicate developers are not allowed");
  }
  const developers = await User.find({
    _id: { $in: uniqueIds }, role: "developer", isActive: true
  }).select("_id");
  if (developers.length !== uniqueIds.length) {
    throw new ApiError(400, "Every team member must be an active developer");
  }
  const client = await User.findOne({ _id: clientId, role: "client", isActive: true });
  if (!client) throw new ApiError(400, "Project client must be an active client");
}

/** Ensure leadDeveloper (if given) is actually in the developers array */
function validateLeadDeveloper(leadDeveloperId, developerIds) {
  if (!leadDeveloperId) return; // optional — no lead is fine
  const inTeam = developerIds.map(String).includes(String(leadDeveloperId));
  if (!inTeam) throw new ApiError(400, "Lead developer must be a member of the project team");
}

function populateProject(query) {
  return query
    .populate("client",        "name email publicUserId")
    .populate("developers",    "name email publicUserId")
    .populate("leadDeveloper", "name email publicUserId");
}

/**
 * Privacy layer — strips real names based on viewer role:
 *  - client  → sees developers as "Developer #N", no emails
 *  - developer → sees client as "Project Client", no emails
 *  - admin  → sees everything
 */
function applyPrivacy(project, viewerRole) {
  if (viewerRole === "admin") return project; // admin sees all

  // Work on a plain JS object (toObject if Mongoose doc)
  const p = project.toObject ? project.toObject() : { ...project };

  if (viewerRole === "client") {
    // Hide developer identities
    if (Array.isArray(p.developers)) {
      p.developers = p.developers.map((d, i) => ({
        _id:         d._id,
        name:        `Developer #${i + 1}`,
        publicUserId: `DEV-${i + 1}`,
        email:       undefined,
      }));
    }
    if (p.leadDeveloper) {
      const idx = (p.developers || []).findIndex(
        (d) => String(d._id) === String(p.leadDeveloper._id || p.leadDeveloper)
      );
      p.leadDeveloper = {
        _id:         p.leadDeveloper._id || p.leadDeveloper,
        name:        idx >= 0 ? `Developer #${idx + 1}` : "Lead Developer",
        publicUserId: idx >= 0 ? `DEV-${idx + 1}` : "LEAD",
      };
    }
  }

  if (viewerRole === "developer") {
    // Hide client identity
    if (p.client) {
      p.client = {
        _id:  p.client._id || p.client,
        name: "Project Client",
        publicUserId: "CLIENT",
        email: undefined,
      };
    }
  }

  return p;
}

// ── Controllers ────────────────────────────────────────────────────────────────

async function createProject(req, res) {
  const { name, description, client, developers, leadDeveloper, deadline, tags } = req.body;
  if (!name || !client) throw new ApiError(400, "name and client are required");

  await validateTeam(client, developers);
  validateLeadDeveloper(leadDeveloper, developers);

  const project = await Project.create({
    name, description, client, developers,
    leadDeveloper: leadDeveloper || developers[0], // default: first developer is lead
    deadline,
    tags: tags || [],
    createdBy: req.user._id
  });

  await User.findByIdAndUpdate(client, { lastProjectActivityAt: new Date() });
  await logActivity(project._id, req.user._id, "Project created", { name });

  setImmediate(() => {
    sendProjectEmailNotifications({
      projectId:     project._id,
      title:         "New Project Created",
      summary:       `You have been added to project "${project.name}". Open Revora to view milestones and tasks.`,
      recipientIds:  [client, ...developers],
      excludeUserId: req.user._id,
    }).catch(() => {});
  });

  const populated = await populateProject(Project.findById(project._id));
  res.status(201).json({ success: true, data: populated });
}

async function listProjects(req, res) {
  const filter = {};
  if (req.user.role === "client")    filter.client     = req.user._id;
  if (req.user.role === "developer") filter.developers = req.user._id;
  if (req.query.status) filter.status = req.query.status;

  const projects = await populateProject(Project.find(filter).sort({ updatedAt: -1 }));
  const data = projects.map((p) => applyPrivacy(p, req.user.role));
  res.json({ success: true, data });
}

async function getProject(req, res) {
  const project = await populateProject(Project.findById(req.params.id));
  if (!project) throw new ApiError(404, "Project not found");
  assertProjectAccess(project, req.user);
  res.json({ success: true, data: applyPrivacy(project, req.user.role) });
}

async function updateProject(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, "Project not found");

  const allowed = ["name", "description", "status", "deadline", "tags"];
  for (const key of allowed) {
    if (req.body[key] !== undefined) project[key] = req.body[key];
  }

  if (req.body.client) {
    await validateTeam(req.body.client, req.body.developers || project.developers);
    project.client = req.body.client;
  }

  if (req.body.developers) {
    await validateTeam(project.client, req.body.developers);
    project.developers = req.body.developers;
  }

  if (req.body.leadDeveloper !== undefined) {
    const devList = req.body.developers || project.developers;
    validateLeadDeveloper(req.body.leadDeveloper, devList);
    project.leadDeveloper = req.body.leadDeveloper || null;
  }

  await project.save();
  await logActivity(project._id, req.user._id, "Project updated", req.body);

  setImmediate(() => {
    sendProjectEmailNotifications({
      projectId:     project._id,
      title:         `Project Updated (${project.status})`,
      summary:       `Project "${project.name}" was updated. Current stage: ${project.status}.`,
      recipientIds:  [project.client, ...(project.developers || [])],
      excludeUserId: req.user._id,
    }).catch(() => {});
  });

  res.json({ success: true, data: project });
}

async function updateTeam(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, "Project not found");

  const { developers, leadDeveloper } = req.body;
  await validateTeam(project.client, developers);
  validateLeadDeveloper(leadDeveloper, developers);

  project.developers    = developers;
  project.leadDeveloper = leadDeveloper || developers[0];
  await project.save();

  await logActivity(project._id, req.user._id, "Project team updated", { developers, leadDeveloper });
  const populated = await populateProject(Project.findById(project._id));
  res.json({ success: true, data: populated });
}

async function recalculateProgress(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, "Project not found");

  assertProjectAccess(project, req.user, { allowClient: false, allowDeveloper: true });

  const total = await Task.countDocuments({ project: project._id });
  const done  = await Task.countDocuments({ project: project._id, status: "done" });
  project.progress = total ? Math.round((done / total) * 100) : 0;
  await project.save();

  res.json({ success: true, data: { progress: project.progress } });
}

async function deleteProject(req, res) {
  const project = await Project.findById(req.params.id);
  if (!project) throw new ApiError(404, "Project not found");

  const projectId = project._id;
  await Promise.all([
    Task.deleteMany({ project: projectId }),
    Message.deleteMany({ project: projectId }),
    (async () => { try { const Activity = require("../models/Activity"); await Activity.deleteMany({ project: projectId }); } catch {} })(),
    (async () => { try { const Feedback = require("../models/Feedback"); await Feedback.deleteMany({ project: projectId }); } catch {} })(),
    (async () => { try { const Notification = require("../models/Notification"); await Notification.deleteMany({ project: projectId }); } catch {} })(),
  ]);

  await Project.findByIdAndDelete(projectId);
  res.json({ success: true, message: "Project and all related data deleted successfully" });
}

module.exports = { createProject, listProjects, getProject, updateProject, updateTeam, recalculateProgress, deleteProject };
