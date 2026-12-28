const router = require("express").Router();
const c = require("../controllers/messageController");
const { protect } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.get("/project/:projectId", protect, asyncHandler(c.listMessages));
router.delete("/:messageId",     protect, asyncHandler(c.deleteMessage));

module.exports = router;
