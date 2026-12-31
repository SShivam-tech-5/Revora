const router      = require("express").Router();
const c           = require("../controllers/dmController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.use(protect);

router.get("/admins",         authorize("client", "developer"),          asyncHandler(c.listAdmins));
router.get("/users",          authorize("admin"),                        asyncHandler(c.listAllUsers));  // admin → pick any user
router.get("/threads",        authorize("admin", "developer"),           asyncHandler(c.listThreads));
router.delete("/:messageId",  authorize("admin", "client", "developer"), asyncHandler(c.deleteDM));
router.get("/:withUserId",    authorize("admin", "client", "developer"), asyncHandler(c.getThread));

module.exports = router;
