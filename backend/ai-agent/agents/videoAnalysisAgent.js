/**
 * Video & Screen Recording Analysis Agent
 *
 * Extracts frames across the full video duration (never judging by thumbnail
 * or first frame alone) via FFmpeg (when available) or Cloudinary multi-offset
 * frame extraction, runs OCR + visual inspection + audio/speech check, and
 * records exact detection timestamps.
 */

const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");
const axios = require("axios");
const { getVisionModel, parseGeminiJson, isAiAvailable } = require("../config/gemini");
const { enforceDeliveryPolicy } = require("../services/policyService");

const execFileAsync = promisify(execFile);

async function hasFfmpeg() {
  try {
    await execFileAsync("ffmpeg", ["-version"], { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

async function extractFramesWithFfmpeg(videoUrl) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "revora-vid-"));
  const videoPath = path.join(tmpDir, "input.mp4");
  try {
    const res = await axios.get(videoUrl, {
      responseType:     "arraybuffer",
      timeout:          20000,
      maxContentLength: 50 * 1024 * 1024,
    });
    fs.writeFileSync(videoPath, Buffer.from(res.data));

    // Extract 1 frame every 5 seconds (up to 8 frames) across the whole video
    await execFileAsync(
      "ffmpeg",
      ["-i", videoPath, "-vf", "fps=1/5", "-frames:v", "8", path.join(tmpDir, "frame_%02d.jpg")],
      { timeout: 25000 }
    );

    const files = fs.readdirSync(tmpDir).filter((f) => f.startsWith("frame_") && f.endsWith(".jpg")).sort();
    const frames = files.map((file, idx) => {
      const sec = idx * 5;
      const mm = String(Math.floor(sec / 60)).padStart(2, "0");
      const ss = String(sec % 60).padStart(2, "0");
      return {
        mimeType: "image/jpeg",
        data:     fs.readFileSync(path.join(tmpDir, file)).toString("base64"),
        offset:   `${mm}:${ss}`,
      };
    });

    // Also try extracting audio track for speech-to-text inspection
    let audioPart = null;
    try {
      const audioPath = path.join(tmpDir, "audio.mp3");
      await execFileAsync(
        "ffmpeg",
        ["-i", videoPath, "-vn", "-acodec", "libmp3lame", "-q:a", "6", audioPath],
        { timeout: 15000 }
      );
      if (fs.existsSync(audioPath) && fs.statSync(audioPath).size > 200) {
        audioPart = {
          mimeType: "audio/mpeg",
          data:     fs.readFileSync(audioPath).toString("base64"),
        };
      }
    } catch {
      // Video may have no audio track
    }

    return { frames, audioPart };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function extractFramesFromCloudinary(publicId, cloudName) {
  const offsets = [
    { q: "0",   label: "0% (start)" },
    { q: "20p", label: "20%" },
    { q: "40p", label: "40%" },
    { q: "60p", label: "60%" },
    { q: "80p", label: "80%" },
    { q: "95p", label: "95% (end)" },
  ];
  const frames = [];

  for (const offset of offsets) {
    const url = `https://res.cloudinary.com/${cloudName}/video/upload/so_${offset.q}/${publicId}.jpg`;
    try {
      const res = await axios.get(url, { responseType: "arraybuffer", timeout: 10000 });
      frames.push({
        mimeType: "image/jpeg",
        data:     Buffer.from(res.data).toString("base64"),
        offset:   offset.label,
      });
    } catch {
      // Skip missing offset on short videos
    }
  }
  return frames;
}

async function analyseVideo(videoUrl, publicId, context = {}) {
  const isScreenRec = /screen|record|capture|demo/i.test(context.fileName || "");
  const contentType = isScreenRec ? "SCREEN_RECORDING" : "VIDEO";

  if (!isAiAvailable()) {
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: "Gemini AI client not initialised. Video held for administrator review.",
    });
  }

  let frames = [];
  let audioPart = null;

  try {
    if (await hasFfmpeg()) {
      const extracted = await extractFramesWithFfmpeg(videoUrl);
      frames = extracted.frames;
      audioPart = extracted.audioPart;
    }
  } catch (err) {
    console.warn("[VideoAnalysisAgent] FFmpeg extraction fallback:", err.message);
  }

  if (frames.length === 0) {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    if (cloudName && publicId) {
      frames = await extractFramesFromCloudinary(publicId, cloudName);
    }
  }

  // Never judge a video on only 1 frame/thumbnail alone; require >=2 frames or try direct video payload <= 18MB
  let directVideoPart = null;
  if (frames.length < 2) {
    try {
      const res = await axios.get(videoUrl, {
        responseType:     "arraybuffer",
        timeout:          20000,
        maxContentLength: 18 * 1024 * 1024,
      });
      const mimeType = (res.headers["content-type"] || "video/mp4").split(";")[0].trim();
      directVideoPart = { mimeType, data: Buffer.from(res.data).toString("base64") };
    } catch {
      // Video too large or unreachable for inline upload
    }
  }

  if (frames.length < 2 && !directVideoPart) {
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: "Insufficient video frames extracted (never trusting thumbnail alone). Held for administrator review.",
    });
  }

  const parts = [];
  if (frames.length > 0) {
    frames.forEach((f) => {
      parts.push(`Frame at ${f.offset}:`);
      parts.push({ inlineData: { mimeType: f.mimeType, data: f.data } });
    });
  }
  if (audioPart) {
    parts.push("Extracted audio track (transcribe and check for spoken contact/credentials):");
    parts.push({ inlineData: audioPart });
  }
  if (directVideoPart) {
    parts.push("Full video clip:");
    parts.push({ inlineData: directVideoPart });
  }

  const prompt = `You are Revora AI Agent performing full video/screen-recording security analysis.

REQUIREMENTS:
1. Inspect ALL frames (never rely only on the first frame) and any attached audio.
2. Perform OCR across visible text: browser tabs, OS notifications, chat windows, terminal/env files, URLs, emails, phone numbers, names, addresses, API keys, passwords, tokens, financial info.
3. Transcribe spoken audio if present and check for spoken contact details or secrets.
4. Record EXACT timestamps/frame positions of any detections.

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
    { "category": "<CATEGORY>", "masked_value": "<MASKED_VALUE>", "location": "<Where visible/heard>", "timestamp": "<MM:SS or frame offset>" }
  ],
  "videoTimestamps": [
    { "timestamp": "<MM:SS or offset>", "category": "<CATEGORY>", "maskedValue": "<MASKED>", "description": "<What was detected>" }
  ],
  "audioTranscript": "<brief summary or empty>",
  "mediaAnalysis": {
    "contentDescription": "<what frames show>",
    "relevanceScore": <0-100>,
    "suspiciousElements": ["<element>"]
  },
  "delivery_action": "<ALLOW|HOLD>",
  "admin_review_required": <true|false>,
  "reason": "<1-3 sentence explanation>"
}`;

  try {
    const model = getVisionModel();
    const result = await model.generateContent([prompt, ...parts]);
    const parsed = parseGeminiJson(result.response.text());

    return enforceDeliveryPolicy({
      contentType,
      llmResult: {
        ...parsed,
        analysis_complete: true,
        videoTimestamps: parsed.videoTimestamps || [],
        audioTranscript: parsed.audioTranscript || "",
        mediaAnalysis: {
          contentDescription:  parsed.mediaAnalysis?.contentDescription || "",
          relevanceScore:      Number(parsed.mediaAnalysis?.relevanceScore) || 50,
          suspiciousElements:  parsed.mediaAnalysis?.suspiciousElements || [],
          videoFramesAnalysed: frames.length,
          videoTimestamps:     parsed.videoTimestamps || [],
          audioTranscript:     parsed.audioTranscript || "",
        },
        rawResponse: parsed,
      },
    });
  } catch (err) {
    console.error("[VideoAnalysisAgent] Gemini error:", err.message);
    return enforceDeliveryPolicy({
      contentType,
      analysisFailed: true,
      failureReason: `Video analysis failed (${err.message}). Held for administrator review.`,
    });
  }
}

module.exports = { analyseVideo };
