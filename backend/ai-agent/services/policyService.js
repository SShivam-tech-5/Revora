/**
 * Security Policy & Structured Decision Enforcer
 *
 * Implements Sections 7, 8, 9, 13, 15, and 16 of the Revora AI Agent policy.
 * Never lets an LLM response alone authorize delivery if deterministic checks
 * or confidence/completeness gates require holding the content.
 */

const CONTENT_STATUSES = [
  "PROCESSING",
  "SAFE",
  "PENDING_ADMIN_REVIEW",
  "APPROVED",
  "REJECTED",
  "OVERDUE",
  "REDACTION_REQUIRED",
  "REUPLOAD_REQUIRED",
  "ANALYSIS_FAILED",
];

const RISK_LEVELS = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
const REVIEW_WINDOW_MS = 24 * 60 * 60 * 1000;

function scoreToRiskLevel(score) {
  const n = Number(score) || 0;
  if (n >= 85) return "CRITICAL";
  if (n >= 60) return "HIGH";
  if (n >= 26) return "MEDIUM";
  return "LOW";
}

function riskLevelToLegacyCategory(riskLevel) {
  switch (String(riskLevel || "").toUpperCase()) {
    case "CRITICAL": return "critical";
    case "HIGH":     return "high";
    case "MEDIUM":   return "medium";
    default:         return "low";
  }
}

function riskLevelMinScore(riskLevel) {
  switch (String(riskLevel || "").toUpperCase()) {
    case "CRITICAL": return 90;
    case "HIGH":     return 75;
    case "MEDIUM":   return 45;
    default:         return 5;
  }
}

const CRITICAL_CATEGORIES = new Set([
  "PASSWORD", "API_KEY", "JWT_SECRET", "JWT_TOKEN", "ACCESS_TOKEN",
  "DB_CREDENTIAL", "PRIVATE_KEY", "AUTH_CODE", "BANK_ACCOUNT",
  "UPI_ID", "PAYMENT_CREDENTIAL", "GOVT_ID", "FINANCIAL_DOCUMENT",
  "CREDENTIAL",
]);

const HIGH_CATEGORIES = new Set([
  "PHONE_NUMBER", "WHATSAPP_NUMBER", "EMAIL", "SOCIAL_MEDIA",
  "TELEGRAM_ID", "PROFILE_LINK", "ADDRESS", "LOCATION", "GPS_COORDINATES",
  "PERSONAL_INFO", "FULL_NAME", "IDENTITY_DISCLOSURE", "CONTACT_SHARING",
  "CHAT_WINDOW", "BROWSER_TAB", "CONFIDENTIAL_DOCUMENT", "THREAT",
]);

function highestRiskFromDetections(detections = []) {
  let highest = "LOW";
  for (const d of detections) {
    const cat = String(d.category || "").toUpperCase();
    if (CRITICAL_CATEGORIES.has(cat)) return "CRITICAL";
    if (HIGH_CATEGORIES.has(cat)) highest = "HIGH";
    else if (highest === "LOW") highest = "MEDIUM";
  }
  return highest;
}

/**
 * Normalize & independently enforce delivery policy on any analysis output.
 */
function enforceDeliveryPolicy({
  contentType = "MESSAGE",
  llmResult = null,
  preDetections = [],
  analysisFailed = false,
  failureReason = "",
}) {
  const now = new Date();
  const detections = [];
  const seen = new Set();

  const pushDetection = (d) => {
    if (!d || !d.category) return;
    const key = `${d.category}:${d.masked_value || d.maskedValue || ""}:${d.timestamp || ""}`;
    if (seen.has(key)) return;
    seen.add(key);
    detections.push({
      category: String(d.category).toUpperCase(),
      masked_value: String(d.masked_value || d.maskedValue || "[REDACTED]"),
      location: String(d.location || "Content body"),
      ...(d.timestamp ? { timestamp: String(d.timestamp) } : {}),
    });
  };

  for (const d of preDetections || []) pushDetection(d);
  for (const d of llmResult?.detections || []) pushDetection(d);

  // Rule 10 & 15: Failed or incomplete analysis is NEVER treated as SAFE
  if (analysisFailed || !llmResult || llmResult.analysis_complete === false) {
    const deadline = new Date(now.getTime() + REVIEW_WINDOW_MS).toISOString();
    const minLevel = preDetections.length > 0 ? highestRiskFromDetections(preDetections) : "MEDIUM";
    const riskScore = Math.max(riskLevelMinScore(minLevel), 50);
    return {
      status: "ANALYSIS_FAILED",
      content_type: contentType,
      risk_level: minLevel,
      riskScore,
      riskCategory: riskLevelToLegacyCategory(minLevel),
      confidence: preDetections.length > 0 ? 75 : 0,
      detections,
      flags: llmResult?.flags?.length ? llmResult.flags : ["analysis_failed"],
      analysis_complete: false,
      delivery_action: "HOLD",
      admin_review_required: true,
      review_deadline: deadline,
      flaggedAt: now,
      reviewDeadline: new Date(deadline),
      reason: failureReason || "Automated security analysis could not complete. Content held for administrator review.",
      mediaAnalysis: llmResult?.mediaAnalysis,
      videoTimestamps: llmResult?.videoTimestamps || [],
      audioTranscript: llmResult?.audioTranscript || "",
      rawResponse: llmResult?.rawResponse,
    };
  }

  // Merge LLM risk level + score + deterministic detections
  let riskLevel = String(llmResult.risk_level || "").toUpperCase();
  if (!RISK_LEVELS.includes(riskLevel)) {
    riskLevel = scoreToRiskLevel(llmResult.riskScore);
  }

  const detHighest = highestRiskFromDetections(detections);
  const rank = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };
  if (rank[detHighest] > rank[riskLevel]) {
    riskLevel = detHighest;
  }

  const confidence = Math.min(100, Math.max(0, Number(llmResult.confidence ?? 80)));
  let riskScore = Math.min(
    100,
    Math.max(0, Number(llmResult.riskScore ?? riskLevelMinScore(riskLevel)))
  );
  if (riskScore < riskLevelMinScore(riskLevel) && riskLevel !== "LOW") {
    riskScore = riskLevelMinScore(riskLevel);
  }

  const llmWantsHold =
    llmResult.delivery_action === "HOLD" ||
    llmResult.admin_review_required === true ||
    llmResult.status === "PENDING_ADMIN_REVIEW" ||
    llmResult.status === "REVIEW_REQUIRED";

  const lowConfidenceHold = confidence < 55 && (riskScore > 15 || detections.length > 0);
  const hasDetections = detections.length > 0;
  const nonLowRisk = riskLevel !== "LOW";

  // Independent backend decision: SAFE only if ALL criteria pass
  const isSafe =
    !hasDetections &&
    !nonLowRisk &&
    !llmWantsHold &&
    !lowConfidenceHold &&
    riskScore <= 25;

  if (isSafe) {
    return {
      status: "SAFE",
      content_type: contentType,
      risk_level: "LOW",
      riskScore,
      riskCategory: "low",
      confidence,
      detections: [],
      flags: llmResult.flags?.length ? llmResult.flags : ["none"],
      analysis_complete: true,
      delivery_action: "ALLOW",
      admin_review_required: false,
      review_deadline: null,
      flaggedAt: null,
      reviewDeadline: null,
      reason: llmResult.reason || llmResult.explanation || "No sensitive information detected.",
      mediaAnalysis: llmResult.mediaAnalysis,
      videoTimestamps: llmResult.videoTimestamps || [],
      audioTranscript: llmResult.audioTranscript || "",
      rawResponse: llmResult.rawResponse,
    };
  }

  // Otherwise HOLD for administrator review with 24-hour deadline
  if (riskLevel === "LOW" && (hasDetections || llmWantsHold || lowConfidenceHold)) {
    riskLevel = "MEDIUM";
    riskScore = Math.max(riskScore, 45);
  }

  const deadline = new Date(now.getTime() + REVIEW_WINDOW_MS);
  return {
    status: "PENDING_ADMIN_REVIEW",
    content_type: contentType,
    risk_level: riskLevel,
    riskScore,
    riskCategory: riskLevelToLegacyCategory(riskLevel),
    confidence,
    detections,
    flags: llmResult.flags?.length ? llmResult.flags : ["review_required"],
    analysis_complete: true,
    delivery_action: "HOLD",
    admin_review_required: true,
    review_deadline: deadline.toISOString(),
    flaggedAt: now,
    reviewDeadline: deadline,
    reason:
      llmResult.reason ||
      llmResult.explanation ||
      "Potential sensitive or suspicious information detected. Held for administrator review.",
    mediaAnalysis: llmResult.mediaAnalysis,
    videoTimestamps: llmResult.videoTimestamps || [],
    audioTranscript: llmResult.audioTranscript || "",
    rawResponse: llmResult.rawResponse,
  };
}

module.exports = {
  CONTENT_STATUSES,
  RISK_LEVELS,
  REVIEW_WINDOW_MS,
  scoreToRiskLevel,
  riskLevelToLegacyCategory,
  enforceDeliveryPolicy,
};
