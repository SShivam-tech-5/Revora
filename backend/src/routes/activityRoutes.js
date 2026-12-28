const router = require("express").Router();
const c = require("../controllers/activityController");
const { protect } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.get("/project/:projectId", protect, asyncHandler(c.listActivities));

module.exports = router;
