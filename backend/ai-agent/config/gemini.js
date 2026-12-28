/**
 * Gemini AI Client Configuration
 *
 * Uses the unified @google/genai SDK with gemini-3.6-flash for text, vision,
 * document OCR, video frames, and audio speech-to-text analysis.
 */

const { GoogleGenAI } = require("@google/genai");

if (!process.env.GEMINI_API_KEY) {
  console.warn(
    "[AI Agent] WARNING: GEMINI_API_KEY is not set. AI analysis will hold suspicious/unverified content."
  );
}

const genAI = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.6-flash";
const FALLBACK_MODELS = [
  MODEL_NAME,
  "gemini-2.5-flash",
  "gemini-3.5-flash-lite",
].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i);

const GENERATION_CONFIG = {
  temperature:      0.1,
  maxOutputTokens:  1536,
  responseMimeType: "application/json",
};

const SAFETY_SETTINGS = [
  { category: "HARM_CATEGORY_HARASSMENT",       threshold: "BLOCK_ONLY_HIGH" },
  { category: "HARM_CATEGORY_HATE_SPEECH",      threshold: "BLOCK_ONLY_HIGH" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT",threshold: "BLOCK_ONLY_HIGH" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT",threshold: "BLOCK_ONLY_HIGH" },
];

function isRetryableModelError(err) {
  const msg = String(err?.message || "");
  return (
    err?.status === 429 ||
    err?.status === 503 ||
    err?.status === 404 ||
    /"code"\s*:\s*(429|503|404)/.test(msg) ||
    /RESOURCE_EXHAUSTED|UNAVAILABLE|NOT_FOUND/i.test(msg)
  );
}

async function generateWithFallback(contents, configExtra = {}) {
  if (!genAI) throw new Error("Gemini AI client not initialised. Set GEMINI_API_KEY.");
  let lastErr;
  for (const model of FALLBACK_MODELS) {
    try {
      const response = await genAI.models.generateContent({
        model,
        contents,
        config: {
          ...GENERATION_CONFIG,
          ...configExtra,
          safetySettings: SAFETY_SETTINGS,
        },
      });
      return response.text;
    } catch (err) {
      lastErr = err;
      if (!isRetryableModelError(err)) throw err;
    }
  }
  throw lastErr;
}

async function generateText(prompt) {
  return generateWithFallback(prompt);
}

async function generateVision(contents) {
  return generateWithFallback(contents);
}

function parseGeminiJson(text) {
  const cleaned = String(text || "")
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i,     "")
    .replace(/```$/i,         "")
    .trim();
  return JSON.parse(cleaned);
}

function isAiAvailable() {
  return Boolean(genAI);
}

function getTextModel() {
  if (!genAI) throw new Error("Gemini AI client not initialised. Set GEMINI_API_KEY.");
  return {
    generateContent: async (prompt) => {
      const text = await generateText(typeof prompt === "string" ? prompt : JSON.stringify(prompt));
      return { response: { text: () => text } };
    }
  };
}

function getVisionModel() {
  if (!genAI) throw new Error("Gemini AI client not initialised. Set GEMINI_API_KEY.");
  return {
    generateContent: async (contents) => {
      const text = await generateVision(contents);
      return { response: { text: () => text } };
    }
  };
}

module.exports = {
  generateText,
  generateVision,
  getTextModel,
  getVisionModel,
  parseGeminiJson,
  isAiAvailable,
  MODEL_NAME,
};
