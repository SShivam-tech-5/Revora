/**
 * Suspicious Activity Detection Agent
 *
 * Monitors patterns ACROSS multiple analyses for a single user
 * within a rolling 1-hour window.
 *
 * Detects:
 * - Repeated flagged messages (spam-like behaviour)
 * - Multiple high-risk activities in a short window
 * - Same flag appearing 3+ times (persistent bad behaviour)
 * - Elevated average risk score across recent activity
 */

const AIAnalysis = require("../models/AIAnalysis");

const WINDOW_MS        = 60 * 60 * 1000;   // 1-hour rolling window
const FLAGGED_THRESHOLD = 10;               // >10 flagged items in 1h = suspicious
const HIGH_RISK_THRESHOLD = 3;             // >=3 high-risk items in 1h = suspicious
const REPEAT_FLAG_THRESHOLD = 3;           // same flag >=3 times = suspicious
const AVG_SCORE_THRESHOLD = 55;            // average score >=55 over 5+ items = suspicious

async function detectSuspiciousPatterns(userId, latestAnalysis) {
  const since = new Date(Date.now() - WINDOW_MS);

  const recent = await AIAnalysis.find({ user: userId, createdAt: { $gte: since } })
    .select("riskScore riskCategory flags activityType createdAt")
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  // Need at least 2 data points to detect a pattern
  if (recent.length < 2) {
    return { isPatternSuspicious: false, patternScore: 0, patternExplanation: null };
  }

  const flaggedCount  = recent.filter(a => a.riskCategory !== "low").length;
  const highRiskCount = recent.filter(a => a.riskCategory === "high").length;
  const avgScore      = recent.reduce((s, a) => s + a.riskScore, 0) / recent.length;

  // Count frequency of each flag
  const flagFreq = {};
  recent.flatMap(a => a.flags || []).forEach(f => {
    if (f !== "none") flagFreq[f] = (flagFreq[f] || 0) + 1;
  });
  const repeatedFlags = Object.entries(flagFreq)
    .filter(([, cnt]) => cnt >= REPEAT_FLAG_THRESHOLD)
    .map(([f]) => f);

  let isPatternSuspicious = false;
  let patternScore        = 0;
  const reasons           = [];

  if (flaggedCount >= FLAGGED_THRESHOLD) {
    isPatternSuspicious = true;
    patternScore = Math.min(100, 50 + flaggedCount * 3);
    reasons.push(`${flaggedCount} flagged activities in last hour (threshold: ${FLAGGED_THRESHOLD})`);
  }

  if (highRiskCount >= HIGH_RISK_THRESHOLD) {
    isPatternSuspicious = true;
    patternScore = Math.max(patternScore, 75);
    reasons.push(`${highRiskCount} HIGH-RISK activities in last hour`);
  }

  if (repeatedFlags.length > 0) {
    isPatternSuspicious = true;
    patternScore = Math.max(patternScore, 65);
    reasons.push(`Repeated flags: ${repeatedFlags.join(", ")} (appeared ${REPEAT_FLAG_THRESHOLD}+ times)`);
  }

  if (avgScore >= AVG_SCORE_THRESHOLD && recent.length >= 5) {
    isPatternSuspicious = true;
    patternScore = Math.max(patternScore, 60);
    reasons.push(`Average risk score of ${avgScore.toFixed(0)} across ${recent.length} recent activities`);
  }

  return {
    isPatternSuspicious,
    patternScore,
    patternExplanation: reasons.length > 0
      ? `Suspicious behaviour pattern: ${reasons.join(". ")}`
      : null,
    stats: {
      totalRecentAnalyses: recent.length,
      flaggedCount,
      highRiskCount,
      repeatedFlags,
      avgScore: Math.round(avgScore)
    }
  };
}

module.exports = { detectSuspiciousPatterns };
