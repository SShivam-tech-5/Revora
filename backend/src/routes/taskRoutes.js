const router = require("express").Router();
const c = require("../controllers/taskController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.use(protect);

router.get("/project/:projectId", asyncHandler(c.listTasks));
router.post("/", authorize("admin", "developer"), asyncHandler(c.createTask));
router.patch("/:id", authorize("admin", "developer"), asyncHandler(c.updateTask));
router.delete("/:id", authorize("admin"), asyncHandler(c.deleteTask));

module.exports = router;
