const Activity = require("../models/Activity");

async function logActivity(project, actor, action, metadata = {}) {
  return Activity.create({ project, actor, action, metadata });
}

module.exports = { logActivity };
