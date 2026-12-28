/**
 * Image & Screenshot Analysis Agent
 *
 * Uses Gemini Vision + OCR inspection across the entire image (corners,
 * headers, footers, browser tabs, notifications, chat windows, documents)
 * to detect sensitive information before exposure.
 */

const axios = require("axios");
const { getVisionModel, parseGeminiJson, isAiAvailable } = require("../config/gemini");
const { enforceDeliveryPolicy } = require("../services/policyService");

async function fetchImageAsBase64(url) {
  const res = await axios.get(url, {
    responseType:     "arraybuffer",
    timeout:          15000,
    maxContentLength: 20 * 1024 * 1024,
  });
  const mimeType = (res.headers["content-type"] || "image/jpeg").split(";")[0].trim();
  const data = Buffer.from(res.data).toString("base64");
  return { mimeType, data };
}

async function analyseImage(imageUrl, context = {}) {
  const isScreenshot = /screenshot|screen|capture|snip/i.test(context.fileName || "");
  const contentType = isScreenshot ? "SCREENSHOT" : "IMAGE";

  if (!isAiAvailable()) {
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: "Gemini AI client not initialised. Image held for administrator review.",
    });
  }

  let imageData;
  try {
    imageData = await fetchImageAsBase64(imageUrl);
  } catch (err) {
    console.error("[ImageAnalysisAgent] Fetch failed:", err.message);
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: "Image could not be retrieved for security scan. Held for administrator review.",
    });
  }

  const prompt = `You are Revora AI Agent performing full-image OCR and visual privacy/security inspection.

INSPECT THE ENTIRE IMAGE CAREFULLY — including corners, headers, footers, browser tabs, OS notifications, open chat windows, terminal/env windows, documents, and background text.

DETECT ANY SENSITIVE INFORMATION:
- Personal names of individuals
- Phone / WhatsApp numbers
- Personal email addresses
- Social media / Telegram handles or profile links
- Residential addresses or GPS locations
- Passwords, API keys, JWT secrets, access tokens, DB URIs, private keys, auth codes
- Bank account details, UPI IDs, payment credentials, government IDs, confidential financial documents
- Exposed private chat windows, notifications, or browser tabs containing personal data

FALSE POSITIVE PREVENTION:
- Legitimate UI/code screenshots with generic/dummy data or Revora public IDs (CLT-*, DEV-*) should be marked SAFE (LOW) if no real personal or confidential data is visible.

CONTEXT:
- Uploader role: ${context.uploaderRole || "developer"}
- File name: ${context.fileName || "unknown"}
- Project: "${context.projectName || "unknown"}"
- Project description: "${context.projectDescription || "not provided"}"

Respond ONLY with valid JSON:
{
  "status": "<SAFE|PENDING_ADMIN_REVIEW|REVIEW_REQUIRED>",
  "risk_level": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "riskScore": <0-100>,
  "confidence": <0-100>,
  "flags": ["<flag>"],
  "detections": [
    { "category": "<CATEGORY>", "masked_value": "<MASKED_VALUE>", "location": "<e.g. Top-right browser tab / Chat window>" }
  ],
  "mediaAnalysis": {
    "contentDescription": "<1-2 sentence description>",
    "relevanceScore": <0-100>,
    "suspiciousElements": ["<element>"]
  },
  "delivery_action": "<ALLOW|HOLD>",
  "admin_review_required": <true|false>,
  "reason": "<1-3 sentence explanation>"
}`;

  try {
    const model = getVisionModel();
    const result = await model.generateContent([
      prompt,
      { inlineData: { mimeType: imageData.mimeType, data: imageData.data } },
    ]);
    const parsed = parseGeminiJson(result.response.text());

    return enforceDeliveryPolicy({
      contentType,
      llmResult: {
        ...parsed,
        analysis_complete: true,
        mediaAnalysis: {
          contentDescription: parsed.mediaAnalysis?.contentDescription || "",
          relevanceScore:     Number(parsed.mediaAnalysis?.relevanceScore) || 50,
          suspiciousElements: parsed.mediaAnalysis?.suspiciousElements || [],
        },
        rawResponse: parsed,
      },
    });
  } catch (err) {
    console.error("[ImageAnalysisAgent] Gemini error:", err.message);
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: `Image analysis failed (${err.message}). Held for administrator review.`,
    });
  }
}

module.exports = { analyseImage };
