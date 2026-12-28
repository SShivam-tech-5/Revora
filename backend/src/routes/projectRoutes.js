const router = require("express").Router();
const c = require("../controllers/projectController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.use(protect);

router.get("/", asyncHandler(c.listProjects));
router.get("/:id", asyncHandler(c.getProject));

router.post("/", authorize("admin"), asyncHandler(c.createProject));
router.patch("/:id", authorize("admin"), asyncHandler(c.updateProject));
router.patch("/:id/team", authorize("admin"), asyncHandler(c.updateTeam));
router.post("/:id/recalculate-progress", authorize("admin", "developer"), asyncHandler(c.recalculateProgress));
router.delete("/:id", authorize("admin"), asyncHandler(c.deleteProject));

module.exports = router;

