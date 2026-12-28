const Activity = require("../models/Activity");
const Project = require("../models/Project");
const ApiError = require("../utils/apiError");
const { assertProjectAccess } = require("../utils/projectAccess");

async function listActivities(req, res) {
  const project = await Project.findById(req.params.projectId);
  if (!project) throw new ApiError(404, "Project not found");

  assertProjectAccess(project, req.user);

  const limit = Math.min(Number(req.query.limit) || 50, 100);

  const activities = await Activity.find({ project: project._id })
    .populate("actor", "name role publicUserId")
    .sort({ createdAt: -1 })
    .limit(limit);

  res.json({ success: true, data: activities });
}

module.exports = { listActivities };
