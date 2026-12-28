/**
 * Document & Audio Analysis Agent
 *
 * Inspects uploaded PDFs/documents and audio recordings using Gemini multimodal
 * capabilities (document OCR/text inspection + audio speech-to-text transcript).
 */

const axios = require("axios");
const { getVisionModel, parseGeminiJson, isAiAvailable } = require("../config/gemini");
const { enforceDeliveryPolicy } = require("../services/policyService");

async function fetchBinaryAsBase64(url, fallbackMime) {
  const res = await axios.get(url, {
    responseType:     "arraybuffer",
    timeout:          20000,
    maxContentLength: 20 * 1024 * 1024,
  });
  const mimeType = (res.headers["content-type"] || fallbackMime).split(";")[0].trim();
  const data = Buffer.from(res.data).toString("base64");
  return { mimeType, data };
}

async function analyseDocumentOrAudio(fileUrl, mimeType, context = {}) {
  const isAudio = (mimeType || "").startsWith("audio/");
  const contentType = isAudio ? "AUDIO" : "DOCUMENT";

  if (!isAiAvailable()) {
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: `Gemini AI client not initialised. ${contentType} held for administrator review.`,
    });
  }

  let filePart;
  try {
    filePart = await fetchBinaryAsBase64(fileUrl, mimeType || (isAudio ? "audio/mpeg" : "application/pdf"));
  } catch (err) {
    console.error("[DocumentAudioAgent] Fetch failed:", err.message);
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: `${contentType} could not be fetched for security scan. Held for administrator review.`,
    });
  }

  const prompt = isAudio
    ? `You are Revora AI Agent inspecting an uploaded AUDIO recording.
Transcribe spoken words and detect ANY spoken personal names, phone/WhatsApp numbers, email addresses, social media/Telegram handles, private addresses, passwords, API keys, auth codes, bank/UPI details, or off-platform contact attempts.

CONTEXT:
- Uploader role: ${context.uploaderRole || "unknown"}
- File name: ${context.fileName || "unknown"}
- Project: "${context.projectName || "unknown"}"

Respond ONLY with valid JSON:
{
  "status": "<SAFE|PENDING_ADMIN_REVIEW|REVIEW_REQUIRED>",
  "risk_level": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "riskScore": <0-100>,
  "confidence": <0-100>,
  "flags": ["<flag>"],
  "audioTranscript": "<summary transcript with sensitive values masked>",
  "detections": [
    { "category": "<CATEGORY>", "masked_value": "<MASKED_VALUE>", "location": "Spoken audio", "timestamp": "<MM:SS>" }
  ],
  "mediaAnalysis": {
    "contentDescription": "<audio summary>",
    "relevanceScore": <0-100>,
    "suspiciousElements": ["<element>"]
  },
  "delivery_action": "<ALLOW|HOLD>",
  "admin_review_required": <true|false>,
  "reason": "<1-3 sentence explanation>"
}`
    : `You are Revora AI Agent inspecting an uploaded DOCUMENT (${context.fileName || "PDF/document"}).
Inspect all pages, headers, footers, tables, and embedded text/images for personal names, phone/WhatsApp numbers, personal emails, social handles, private addresses, passwords, API keys, JWT/secrets, DB credentials, bank/UPI/financial info, or government IDs.

CONTEXT:
- Uploader role: ${context.uploaderRole || "unknown"}
- File name: ${context.fileName || "unknown"}
- Project: "${context.projectName || "unknown"}"

Respond ONLY with valid JSON:
{
  "status": "<SAFE|PENDING_ADMIN_REVIEW|REVIEW_REQUIRED>",
  "risk_level": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "riskScore": <0-100>,
  "confidence": <0-100>,
  "flags": ["<flag>"],
  "detections": [
    { "category": "<CATEGORY>", "masked_value": "<MASKED_VALUE>", "location": "<Page/section>" }
  ],
  "mediaAnalysis": {
    "contentDescription": "<document summary>",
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
      { inlineData: { mimeType: filePart.mimeType, data: filePart.data } },
    ]);
    const parsed = parseGeminiJson(result.response.text());

    return enforceDeliveryPolicy({
      contentType,
      llmResult: {
        ...parsed,
        analysis_complete: true,
        audioTranscript: parsed.audioTranscript || "",
        mediaAnalysis: {
          contentDescription: parsed.mediaAnalysis?.contentDescription || "",
          relevanceScore:     Number(parsed.mediaAnalysis?.relevanceScore) || 50,
          suspiciousElements: parsed.mediaAnalysis?.suspiciousElements || [],
          audioTranscript:    parsed.audioTranscript || "",
        },
        rawResponse: parsed,
      },
    });
  } catch (err) {
    console.error("[DocumentAudioAgent] Gemini error:", err.message);
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: `${contentType} analysis failed (${err.message}). Held for administrator review.`,
    });
  }
}

module.exports = { analyseDocumentOrAudio };
