/**
 * Risk Assessment & Warning History Agent
 *
 * Maintains per-user risk history, warning counts, and violation log.
 * Warning history is strictly private to the user and administrators.
 */

const UserRiskHistory = require("../models/UserRiskHistory");

async function updateUserRiskHistory(userId, analysisResult) {
  const { riskScore, riskCategory, risk_level, flags } = analysisResult;

  let history = await UserRiskHistory.findOne({ user: userId });
  if (!history) {
    history = new UserRiskHistory({ user: userId, firstAnalysedAt: new Date() });
  }

  history.totalAnalyses += 1;
  const level = String(risk_level || riskCategory || "LOW").toUpperCase();
  if (level === "CRITICAL")    history.criticalRiskCount = (history.criticalRiskCount || 0) + 1;
  else if (level === "HIGH")   history.highRiskCount += 1;
  else if (level === "MEDIUM") history.mediumRiskCount += 1;
  else                         history.lowRiskCount += 1;

  history.averageRiskScore = Math.round(
    (history.averageRiskScore * (history.totalAnalyses - 1) + riskScore) / history.totalAnalyses
  );

  if (riskScore > history.peakRiskScore) history.peakRiskScore = riskScore;

  history.recentScores = [...(history.recentScores || []), riskScore].slice(-10);

  if (history.recentScores.length >= 4) {
    const half = Math.floor(history.recentScores.length / 2);
    const newer = history.recentScores.slice(-half);
    const older = history.recentScores.slice(0, half);
    const newerAvg = newer.reduce((s, v) => s + v, 0) / newer.length;
    const olderAvg = older.reduce((s, v) => s + v, 0) / older.length;
    const diff = newerAvg - olderAvg;

    if (diff > 10)       history.riskTrend = "increasing";
    else if (diff < -10) history.riskTrend = "decreasing";
    else                 history.riskTrend = "stable";
  }

  const validFlags = (flags || []).filter((f) => f && f !== "none");
  for (const flag of validFlags) {
    const existing = history.flagHistory.find((fh) => fh.flag === flag);
    if (existing) {
      existing.count += 1;
      existing.lastSeen = new Date();
    } else {
      history.flagHistory.push({ flag, count: 1, lastSeen: new Date() });
    }
  }

  history.lastAnalysedAt = new Date();
  await history.save();
  return history;
}

async function recordUserWarning({ userId, alertId, reason, severity = "HIGH", adminId }) {
  let history = await UserRiskHistory.findOne({ user: userId });
  if (!history) {
    history = new UserRiskHistory({ user: userId, firstAnalysedAt: new Date() });
  }
  history.warningCount = (history.warningCount || 0) + 1;
  history.rejectedCount = (history.rejectedCount || 0) + 1;
  history.warnings.push({
    alertId,
    reason,
    severity,
    issuedBy: adminId,
    issuedAt: new Date(),
  });
  await history.save();
  return history;
}

async function recordFalsePositive(userId) {
  let history = await UserRiskHistory.findOne({ user: userId });
  if (!history) return null;
  history.falsePositiveCount = (history.falsePositiveCount || 0) + 1;
  await history.save();
  return history;
}

async function getUserRiskSummary(userId) {
  const history = await UserRiskHistory.findOne({ user: userId }).lean();
  if (!history) return { assessed: false };

  return {
    assessed:           true,
    averageRiskScore:   history.averageRiskScore,
    peakRiskScore:      history.peakRiskScore,
    riskTrend:          history.riskTrend,
    criticalRiskCount:  history.criticalRiskCount || 0,
    highRiskCount:      history.highRiskCount,
    mediumRiskCount:    history.mediumRiskCount,
    warningCount:       history.warningCount || 0,
    rejectedCount:      history.rejectedCount || 0,
    falsePositiveCount: history.falsePositiveCount || 0,
    totalAnalyses:      history.totalAnalyses,
    warnings:           (history.warnings || []).slice(-10).reverse(),
    topFlags:           (history.flagHistory || [])
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
  };
}

module.exports = {
  updateUserRiskHistory,
  recordUserWarning,
  recordFalsePositive,
  getUserRiskSummary,
};
