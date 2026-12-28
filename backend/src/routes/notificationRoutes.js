const router = require("express").Router();
const c = require("../controllers/notificationController");
const { protect } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.use(protect);

router.get("/", asyncHandler(c.listNotifications));
router.patch("/:id/read", asyncHandler(c.markRead));
router.patch("/read-all", asyncHandler(c.markAllRead));

module.exports = router;
