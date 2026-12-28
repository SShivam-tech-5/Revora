const router = require("express").Router();
const c = require("../controllers/dashboardController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.get("/dashboard", protect, authorize("client"), asyncHandler(c.clientDashboard));
router.post("/contact-admin", protect, authorize("client"), asyncHandler(c.contactAdmin));

module.exports = router;
