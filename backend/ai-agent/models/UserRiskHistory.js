const mongoose = require("mongoose");

const warningEntrySchema = new mongoose.Schema(
  {
    alertId:  { type: mongoose.Schema.Types.ObjectId, ref: "SecurityAlert" },
    reason:   { type: String, required: true },
    severity: { type: String, default: "HIGH" },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    issuedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userRiskHistorySchema = new mongoose.Schema(
  {
    user:              { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    totalAnalyses:     { type: Number, default: 0 },
    lowRiskCount:      { type: Number, default: 0 },
    mediumRiskCount:   { type: Number, default: 0 },
    highRiskCount:     { type: Number, default: 0 },
    criticalRiskCount: { type: Number, default: 0 },
    averageRiskScore:  { type: Number, default: 0 },
    peakRiskScore:     { type: Number, default: 0 },
    firstAnalysedAt:   Date,
    lastAnalysedAt:    { type: Date, index: true },
    // Private warning history (Section 11)
    warningCount:       { type: Number, default: 0 },
    rejectedCount:      { type: Number, default: 0 },
    falsePositiveCount: { type: Number, default: 0 },
    warnings:           { type: [warningEntrySchema], default: [] },
    // Most common flags this user has triggered
    flagHistory: [
      {
        flag:     String,
        count:    { type: Number, default: 1 },
        lastSeen: Date
      }
    ],
    // "stable" | "increasing" | "decreasing" — calculated from recent 10 scores
    riskTrend:    { type: String, enum: ["stable", "increasing", "decreasing"], default: "stable" },
    recentScores: { type: [Number], default: [] }  // last 10 risk scores
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserRiskHistory", userRiskHistorySchema);
