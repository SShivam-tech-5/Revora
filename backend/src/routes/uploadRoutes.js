const router = require("express").Router();
const c = require("../controllers/uploadController");
const { protect } = require("../middleware/auth");
const upload = require("../middleware/upload");
const asyncHandler = require("../utils/asyncHandler");

router.post("/", protect, upload.single("file"), asyncHandler(c.uploadFile));

module.exports = router;
