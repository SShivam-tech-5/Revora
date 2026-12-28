const ApiError = require("./apiError");

function assertProjectAccess(project, user, options = {}) {
  const { allowClient = true, allowDeveloper = true, adminOnly = false } = options;

  if (adminOnly) {
    if (user.role !== "admin") throw new ApiError(403, "Admin access required");
    return;
  }

  if (user.role === "admin") return;

  const isClient = allowClient && project.client.equals(user._id);
  const isDeveloper = allowDeveloper && project.developers.some(id => id.equals(user._id));

  if (!isClient && !isDeveloper) {
    throw new ApiError(403, "You do not have access to this project");
  }
}

module.exports = { assertProjectAccess };
