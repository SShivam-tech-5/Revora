/**
 * AI Agent Routes
 * Mounted at: /api/ai-agent
 */

const express      = require("express");
const c            = require("../controllers/aiAgentController");
const { protect, authorize } = require("../../src/middleware/auth");
const asyncHandler = require("../../src/utils/asyncHandler");

const router = express.Router();

// Authenticated sender routes (private to the sender — enforced in controller)
router.get("/my-warnings",                   protect, asyncHandler(c.getMyWarnings));
router.post("/messages/:messageId/resubmit", protect, asyncHandler(c.resubmitMessage));

// Every route below requires a valid admin JWT
router.use(protect, authorize("admin"));

// Dashboard & analytics
router.get("/dashboard",                     asyncHandler(c.getAiDashboard));
router.get("/user-violations",               asyncHandler(c.listUserViolations));

// Security alerts & 6 admin actions
router.get("/alerts",                        asyncHandler(c.listAlerts));
router.get("/alerts/:id",                    asyncHandler(c.getAlert));
router.post("/alerts/:id/decision",          asyncHandler(c.decideAlert));
router.patch("/alerts/:id/review",           asyncHandler(c.reviewAlert));
router.post("/alerts/:id/approve-message",   asyncHandler(c.approveMessage));
router.post("/alerts/:id/reject-message",    asyncHandler(c.rejectMessage));

// AI Analysis Reports & Per-User Risk History
router.get("/analyses",                      asyncHandler(c.listAnalyses));
router.get("/user-risk/:userId",             asyncHandler(c.getUserRisk));

module.exports = router;
