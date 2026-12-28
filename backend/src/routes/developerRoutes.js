const router = require("express").Router();
const c = require("../controllers/dashboardController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.get("/dashboard", protect, authorize("developer"), asyncHandler(c.developerDashboard));

module.exports = router;
