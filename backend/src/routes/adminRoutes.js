const router = require("express").Router();
const c = require("../controllers/adminController");
const { protect, authorize } = require("../middleware/auth");
const asyncHandler = require("../utils/asyncHandler");

// Public onboarding endpoints (token-verified, no admin JWT required)
router.get("/invitations/:token/verify", asyncHandler(c.verifyDeveloperInvitation));
router.post("/invitations/:token/accept", asyncHandler(c.acceptDeveloperInvitation));

// All routes below require admin authentication
router.use(protect, authorize("admin"));

router.get("/dashboard", asyncHandler(c.dashboard));
router.get("/users", asyncHandler(c.listUsers));
router.post("/admins", asyncHandler(c.createAdmin));

// Developer invitations & management
router.post("/developers/invite", asyncHandler(c.inviteDeveloper));
router.get("/invitations", asyncHandler(c.listInvitations));
router.post("/invitations/:id/resend", asyncHandler(c.resendInvitation));
router.patch("/invitations/:id/revoke", asyncHandler(c.revokeInvitation));

// Admin SMTP diagnostics & test email
router.get("/email/status", asyncHandler(c.getEmailStatus));
router.post("/email/test", asyncHandler(c.sendTestEmail));

router.patch("/users/:id/status", asyncHandler(c.setUserStatus));
router.get("/reactivation-requests", asyncHandler(c.listReactivationRequests));
router.patch("/reactivation-requests/:id/approve", asyncHandler(c.approveReactivation));
router.patch("/reactivation-requests/:id/reject", asyncHandler(c.rejectReactivation));

module.exports = router;
