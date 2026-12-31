const router = require("express").Router();
const c = require("../controllers/authController");
const adminC = require("../controllers/adminController");
const { protect } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

router.post("/register", asyncHandler(c.registerClient));
router.post("/login", asyncHandler(c.login));
router.post("/forgot-password", asyncHandler(c.forgotPassword));
router.post("/reset-password", asyncHandler(c.resetPassword));
router.post("/refresh", asyncHandler(c.refresh));
router.post("/reactivation-request", asyncHandler(c.requestReactivation));

// Public developer invitation verification & onboarding
router.get("/invitations/:token", asyncHandler(adminC.verifyDeveloperInvitation));
router.post("/invitations/:token/accept", asyncHandler(adminC.acceptDeveloperInvitation));

router.post("/logout", protect, asyncHandler(c.logout));
router.get("/me", protect, asyncHandler(c.me));
router.patch("/change-password", protect, asyncHandler(c.changePassword));

module.exports = router;
