const router = require("express").Router();
const c = require("../controllers/feedbackController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.use(protect);

router.get("/project/:projectId", asyncHandler(c.listFeedback));
router.post("/", authorize("client", "admin", "developer"), asyncHandler(c.createFeedback));
router.patch("/:id/resolve", authorize("admin", "developer"), asyncHandler(c.resolveFeedback));
router.patch("/:id/decision", authorize("client"), asyncHandler(c.decision));

module.exports = router;
