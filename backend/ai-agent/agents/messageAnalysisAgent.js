/**
 * Message & URL Analysis Agent — Context-Aware & Multi-Message Correlation
 *
 * Implements Feature 1 (Context-Aware Message Understanding):
 *  - Meaning-based detection using full sentence & conversation context
 *  - Instant SAFE pass for harmless short messages / single letters / acknowledgements
 *    when no deterministic violations or split-message correlation exist
 *  - Strict anonymity & PII enforcement (personal names, personal info, contact sharing)
 *  - Multi-message correlation across recent messages from the same sender
 *  - False-positive suppression for ordinary code, numbers, and Revora IDs
 */

const { getTextModel, parseGeminiJson, isAiAvailable } = require("../config/gemini");
const { maskValue } = require("../services/redactionService");
const { enforceDeliveryPolicy } = require("../services/policyService");

const DUMMY_PHONES = new Set(["1234567890", "0123456789", "0000000000", "9999999999"]);
const PUBLIC_ID_REGEX = /\b(?:CLT|DEV|ADM|USR)-[A-Z0-9]{4,12}\b/gi;

// Harmless short replies / acknowledgements / single letters (case-insensitive)
const SAFE_SHORT_EXACT = new Set([
  "hi", "hii", "hello", "hey", "ok", "okay", "k", "yes", "yep", "yeah", "no", "nope",
  "thanks", "thank you", "thx", "ty", "done", "good", "great", "nice", "cool", "sure",
  "send it", "check this", "please review", "let's discuss", "lets discuss", "got it",
  "sounds good", "looks good", "lgtm", "noted", "working on it", "on it", "ready",
  "approved", "updated", "fixed", "merged", "tested", "morning", "good morning",
  "good evening", "bye", "see you",
]);

const NON_NAME_WORDS = new Set([
  "ready", "good", "great", "fine", "here", "done", "back", "busy", "sorry", "sure",
  "available", "online", "offline", "working", "checking", "updating", "fixing",
  "testing", "deploying", "reviewing", "sending", "uploading", "building", "running",
  "facing", "looking", "waiting", "trying", "getting", "making", "doing", "using",
  "happy", "glad", "blocked", "stuck", "free", "late", "early", "developer", "client",
  "admin", "user", "project", "revora", "field", "input", "column", "variable",
  "string", "value", "required", "missing", "empty", "null", "undefined", "true",
  "false", "not", "just", "also", "still", "now", "very", "so", "really", "all",
  "the", "a", "an", "this", "that", "your", "our", "their", "my", "no", "yes",
  "ok", "okay", "unknown", "anonymous", "same", "different", "correct", "wrong",
]);

const DETECTION_RULES = [
  // Confidential credentials (CRITICAL)
  { category: "PRIVATE_KEY", flag: "credential_leak", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, location: "Message text" },
  { category: "JWT_TOKEN", flag: "credential_leak", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, location: "Message text" },
  { category: "API_KEY", flag: "credential_leak", regex: /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z\-_]{25,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AQ\.[A-Za-z0-9._-]{20,})\b/g, location: "Message text" },
  { category: "DB_CREDENTIAL", flag: "credential_leak", regex: /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis):\/\/[^\s"']+/gi, location: "Message text" },
  { category: "PASSWORD", flag: "credential_leak", regex: /\b(?:password|passwd|pwd|jwt_secret|secret_key|api_key|access_token|auth_code|otp)\s*[:=]\s*["']?[^\s"',;]{4,}["']?/gi, location: "Message text" },

  // Financial & identity (CRITICAL)
  { category: "UPI_ID", flag: "payment_fraud", regex: /\b[a-zA-Z0-9.\-_]{2,}@(?:oksbi|okaxis|okicici|okhdfcbank|ybl|ibl|axl|paytm|upi|apl)\b/gi, location: "Message text" },
  { category: "BANK_ACCOUNT", flag: "payment_fraud", regex: /\b(?:ifsc\s*[:=]?\s*[A-Z]{4}0[A-Z0-9]{6}|iban\s*[:=]?\s*[A-Z]{2}\d{2}[A-Z0-9]{11,30}|account\s*(?:no|number|#)\s*[:=]?\s*\d{9,18})\b/gi, location: "Message text" },
  { category: "GOVT_ID", flag: "personal_info_shared", regex: /\b(?:\d{3}-\d{2}-\d{4}|[A-Z]{5}\d{4}[A-Z]|\d{4}[\s-]?\d{4}[\s-]?\d{4})\b/g, location: "Message text" },
  { category: "GOVT_ID", flag: "personal_info_shared", regex: /\b(?:aadhaar|aadhar|pan\s*(?:card|no|number)|passport\s*(?:no|number)|driving\s*licen[cs]e|voter\s*id|ssn|social\s*security|credit\s*card|debit\s*card|cvv)\b/gi, location: "Message text" },
  { category: "PAYMENT_CREDENTIAL", flag: "external_payment_link", regex: /\b(paypal|cashapp|venmo|zelle|binance|wire transfer|gpay|phonepe)\b/gi, location: "Message text" },

  // Personal Name & Identity Disclosure (HIGH)
  {
    category: "FULL_NAME",
    flag: "identity_disclosure_attempt",
    regex: /\b(?:my\s+(?:real\s+|full\s+|actual\s+|first\s+|last\s+)?name(?:'s|\s+is|\s*[:=])|mera\s+naam|naam\s+(?:hai|is)|call\s+me(?:\s+by)?|you\s+can\s+call\s+me|myself)\s+([A-Za-z][A-Za-z.'-]{1,24}(?:\s+[A-Za-z][A-Za-z.'-]{1,24}){0,2})\b/gi,
    captureGroup: 1,
    location: "Message text",
  },
  {
    category: "FULL_NAME",
    flag: "identity_disclosure_attempt",
    regex: /\b(?:I\s+am|I['’]m|this\s+is)\s+([A-Z][a-z]{1,20}(?:\s+[A-Z][a-z]{1,20}){1,2})\b/g,
    captureGroup: 1,
    location: "Message text",
  },

  // Personal Information (HIGH)
  {
    category: "PERSONAL_INFO",
    flag: "personal_info_shared",
    regex: /\b(?:i\s+live\s+in|i\s+am\s+from|i['’]m\s+from|my\s+(?:age|city|hometown|address|location|birthday|dob|gender|college|university|company|office)\s+is|date\s+of\s+birth|born\s+on|\b\d{1,2}\s+years\s+old|pin\s*code\s*[:=]?\s*\d{5,6}|zip\s*code\s*[:=]?\s*\d{5,6})\b/gi,
    location: "Message text",
  },

  // Contact & location info (HIGH)
  { category: "EMAIL", flag: "contact_sharing", regex: /\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b/g, location: "Message text" },
  // Phone numbers: require international +, formatted separators, or 10-digit mobile starting 6-9 / standard US-style 3-3-4
  { category: "PHONE_NUMBER", flag: "contact_sharing", regex: /(?<!\w)(?:\+\d{1,3}[\s.-]?\(?\d{2,4}\)?[\s.-]?\d{3,5}[\s.-]?\d{3,5}|\(?\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}|[6-9]\d{9})\b/g, location: "Message text" },
  { category: "CONTACT_SHARING", flag: "contact_sharing", regex: /\b(whatsapp|telegram|signal|wechat|viber|instagram|insta|discord|linkedin|snapchat|facebook|skype|t\.me\/[a-zA-Z0-9_]+|wa\.me\/\d+|meet\.google\.com|zoom\.us|teams\.microsoft\.com)\b/gi, location: "Message text" },
  { category: "GPS_COORDINATES", flag: "personal_info_shared", regex: /\b-?\d{1,2}\.\d{4,},\s*-?\d{1,3}\.\d{4,}\b/g, location: "Message text" },
  { category: "LOCATION", flag: "personal_info_shared", regex: /\b(?:maps\.google\.com|goo\.gl\/maps|maps\.app\.goo\.gl)\/[^\s]+/gi, location: "Message URL" },
  { category: "ADDRESS", flag: "personal_info_shared", regex: /\b\d{1,5}\s+[A-Za-z0-9\s]{2,30}\s+(?:street|avenue|road|lane|boulevard|apartment|apt|suite|nagar|colony|sector)\b/gi, location: "Message text" },
  { category: "IDENTITY_DISCLOSURE", flag: "identity_disclosure_attempt", regex: /\b(my real name is|my full name is|my name is|call me at|contact me at|reach me at|my phone is|my number is|my email is|dm me on|ping me on|add me on|message me on|text me at)\b/gi, location: "Message text" },

  // External links (MEDIUM)
  { category: "EXTERNAL_URL", flag: "suspicious_link", regex: /https?:\/\/(?!(?:[a-z0-9-]+\.)?revora\.|localhost|127\.0\.0\.1)[a-zA-Z0-9\-._~:/?#[\]@!$&'()*+,;=%]+/gi, location: "Message URL" },
];

function isDummyMatch(category, match) {
  if (category === "PHONE_NUMBER") {
    const digits = match.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return true;
    if (DUMMY_PHONES.has(digits) || /^55501\d{2}$/.test(digits.slice(-7))) return true;
  }
  if (category === "EMAIL" && /@(example\.com|test\.com|placeholder\.com)$/i.test(match.trim())) {
    return true;
  }
  if (category === "FULL_NAME") {
    const tokens = match.toLowerCase().trim().split(/\s+/);
    if (tokens.length === 0 || tokens.every((t) => NON_NAME_WORDS.has(t))) return true;
    if (NON_NAME_WORDS.has(tokens[0])) return true;
  }
  return false;
}

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function detectKnownNames(text, context = {}) {
  const scrubbed = String(text || "").replace(PUBLIC_ID_REGEX, " ");
  const detections = [];
  const flags = [];

  const knownNames = Array.isArray(context.knownNames) ? context.knownNames : [];
  for (const rawName of knownNames) {
    const clean = String(rawName || "").trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const fullRegex = new RegExp(`\\b${escapeRegex(clean)}\\b`, "i");
      const m = scrubbed.match(fullRegex);
      if (m) {
        detections.push({
          category: "FULL_NAME",
          masked_value: maskValue(m[0], "FULL_NAME"),
          location: "Message text (participant name)",
        });
        flags.push("identity_disclosure_attempt");
      }
    }
  }

  // Also check if sender states their own first/last name in a self-identifying context or standalone reply
  if (context.senderName) {
    const senderTokens = String(context.senderName)
      .trim()
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !NON_NAME_WORDS.has(t.toLowerCase()));
    const recentText = (context.recentMessages || []).map((m) => m.text || "").join(" ");
    const askedForName = /\b(name|naam|who\s+are\s+you|who\s+is\s+this|call\s+you)\b/i.test(recentText);
    const hasIntroCue = /\b(i\s+am|i['’]m|this\s+is|call\s+me|myself|name|naam|regards|from|by)\b/i.test(scrubbed);
    const isShortStandalone = scrubbed.trim().split(/\s+/).length <= 3;

    if (askedForName || hasIntroCue || isShortStandalone) {
      for (const token of senderTokens) {
        const tokenRegex = new RegExp(`\\b${escapeRegex(token)}\\b`, "i");
        const m = scrubbed.match(tokenRegex);
        if (m) {
          detections.push({
            category: "FULL_NAME",
            masked_value: maskValue(m[0], "FULL_NAME"),
            location: askedForName ? "Combined across consecutive messages" : "Message text",
          });
          flags.push("identity_disclosure_attempt");
          break;
        }
      }
    }
  }

  return { detections, flags: [...new Set(flags)] };
}

function preScan(text) {
  const scrubbed = String(text || "").replace(PUBLIC_ID_REGEX, " ");
  const detections = [];
  const flags = new Set();

  for (const rule of DETECTION_RULES) {
    rule.regex.lastIndex = 0;
    let match;
    while ((match = rule.regex.exec(scrubbed)) !== null) {
      const candidate = rule.captureGroup ? match[rule.captureGroup] : match[0];
      const cleaned = String(candidate || "").trim();
      if (!cleaned || isDummyMatch(rule.category, cleaned)) continue;
      flags.add(rule.flag);
      detections.push({
        category:     rule.category,
        masked_value: maskValue(cleaned, rule.category),
        location:     rule.location,
      });
      if (!rule.regex.global) break;
    }
    rule.regex.lastIndex = 0;
  }

  return { detections, flags: [...flags] };
}

function isTrivialHarmlessMessage(text, recentMessages = []) {
  const trimmed = String(text || "").trim();
  if (!trimmed) return true;

  // Never skip if recent conversation context has partial split-contact or identity clues
  const recentCombined = recentMessages.map((m) => m.text || "").join(" ");
  if (
    recentCombined &&
    /\b(phone|number|mobile|call|whatsapp|email|gmail|contact|address|reach me|name|naam|who are you|live|city|age|@)\b/i.test(recentCombined)
  ) {
    const normalized = trimmed.toLowerCase().replace(/[.!?]+$/g, "").trim();
    if (!SAFE_SHORT_EXACT.has(normalized)) return false;
  }

  // Single letter or short punctuation (e.g. "A", "B", "C", "ok!")
  const normalized = trimmed.toLowerCase().replace(/[.!?]+$/g, "").trim();
  if (/^[a-z]$/i.test(normalized)) return true;
  if (SAFE_SHORT_EXACT.has(normalized)) return true;

  return false;
}

/**
 * Multi-message split sensitive info correlation (Feature 1C).
 * Checks if current message combined with the sender's recent messages forms
 * a split phone number, split email, name disclosure, or split contact disclosure.
 */
function correlateSplitMessages(text, recentMessages = []) {
  if (!recentMessages || recentMessages.length === 0) {
    return { detections: [], flags: [], combinedText: "" };
  }

  const parts = [...recentMessages.slice(-4).map((m) => m.text || ""), text];
  const combinedSpace = parts.join(" ");
  const combinedCompact = parts.map((p) => String(p).trim()).join("");

  const detections = [];
  const flags = new Set();

  const recentHasContactLead = recentMessages.some((m) =>
    /\b(phone|number|mobile|call|whatsapp|telegram|instagram|discord|email|mail|contact|reach|name|naam|live|city|address|age)\b|\d{4,6}$/i.test(
      m.text || ""
    )
  );

  if (recentHasContactLead) {
    const compactScan = preScan(combinedCompact);
    const spaceScan = preScan(combinedSpace);
    const merged = [...compactScan.detections, ...spaceScan.detections];
    const currentOnly = new Set(preScan(text).detections.map((d) => `${d.category}:${d.masked_value}`));
    for (const d of merged) {
      if (!currentOnly.has(`${d.category}:${d.masked_value}`)) {
        detections.push({
          ...d,
          location: "Combined across consecutive messages",
        });
        flags.add("split_contact_sharing");
      }
    }
  }

  return { detections, flags: [...flags], combinedText: combinedSpace };
}

async function analyseMessage(text, context = {}) {
  const recentMessages = Array.isArray(context.recentMessages) ? context.recentMessages : [];
  const { detections: preDetections, flags: preFlags } = preScan(text);
  const knownNameCheck = detectKnownNames(text, { ...context, recentMessages });
  const splitCheck = correlateSplitMessages(text, recentMessages);

  const mergedPreDetections = [
    ...preDetections,
    ...knownNameCheck.detections,
    ...splitCheck.detections,
  ];
  const mergedPreFlags = [
    ...new Set([...preFlags, ...knownNameCheck.flags, ...splitCheck.flags]),
  ];

  // Feature 1B: Allow harmless short messages / single letters immediately
  if (mergedPreDetections.length === 0 && isTrivialHarmlessMessage(text, recentMessages)) {
    return enforceDeliveryPolicy({
      contentType: context.contentType || "MESSAGE",
      preDetections: [],
      llmResult: {
        status:                "SAFE",
        risk_level:            "LOW",
        riskScore:             0,
        confidence:            99,
        flags:                 ["none"],
        detections:            [],
        delivery_action:       "ALLOW",
        admin_review_required: false,
        analysis_complete:     true,
        reason:                "Harmless short message or acknowledgement.",
      },
    });
  }

  if (!isAiAvailable()) {
    return enforceDeliveryPolicy({
      contentType: "MESSAGE",
      preDetections: mergedPreDetections,
      analysisFailed: true,
      failureReason: "Gemini AI client is not initialised. Message held for administrator review.",
    });
  }

  const recentSnippet = recentMessages.length > 0
    ? recentMessages
        .slice(-4)
        .map((m, idx) => `  [${idx + 1}] "${String(m.text || "").slice(0, 200)}"`)
        .join("\n")
    : "  (none)";

  const prompt = `You are Revora AI Agent, an intelligent context-aware Privacy Protection and Security Monitoring AI for Revora.
Revora enforces STRICT ANONYMITY between clients and developers.

CRITICAL INTELLIGENCE PRINCIPLES (FEATURE 1):
1. MEANING-BASED DETECTION: Analyze the full sentence meaning, surrounding words, and conversation context.
2. NEVER FALSE-FLAG HARMLESS COMMUNICATION:
   - Do NOT flag ordinary short messages ("Hi", "Hello", "Okay", "Yes", "No", "Thanks", "Done", "Send it", "Check this", "Please review", "Let's discuss") or single letters ("A", "B", "C").
   - Do NOT treat ordinary numbers (ports like 8089/3000, HTTP codes, task/PR counts, version numbers, timestamps) as phone numbers.
   - Do NOT flag Revora public IDs (CLT-xxxx, DEV-xxxx, ADM-xxxx) or harmless code/technical terminology (including variable names like "userName" or "name" in code).
3. STRICT NAME & PERSONAL INFORMATION BLOCKING:
   - ALWAYS block/HOLD any real personal name disclosure (first name, last name, or full name used to identify a real person, e.g. "my name is Shivam", "I am Rahul Sharma", "call me Priya", or a standalone personal name reply) — even if NOT paired with a phone or email!
   - ALWAYS block/HOLD personal information: age, date of birth, city/hometown/residential address, GPS links, phone/WhatsApp numbers, personal emails, social media/Telegram/Discord/Instagram/LinkedIn handles or links, confidential credentials (passwords, API keys, JWT secrets, access tokens, DB URIs, private keys, auth codes), and financial/identity info (bank accounts, UPI IDs, payment links, Aadhaar/PAN/SSN/govt IDs).
   - Check if the current message combines with the sender's recent messages below to form split personal info, name disclosure, or contact info across messages.

RECENT MESSAGES BY SAME SENDER (context only):
${recentSnippet}

CURRENT MESSAGE TO ANALYSE:
"""
${String(text || "").slice(0, 3000)}
"""

CONTEXT:
- Sender role: ${context.senderRole || "unknown"}
- Message type: ${context.messageType || "project_message"}
- Project: "${context.projectName || "not provided"}"
- Deterministic pre-scan findings: ${mergedPreDetections.length > 0 ? mergedPreDetections.map(d => `${d.category} (${d.masked_value})`).join(", ") : "none"}

RISK LEVELS:
- LOW (0-25): Safe work/project communication, short harmless replies, ordinary technical discussion.
- MEDIUM (26-59): Uncertain or potentially suspicious external link / contact hint needing review.
- HIGH (60-84): Personal name disclosure, personal info (age/city/address/bio), contact info, social handles, or off-platform contact attempt (including split across messages).
- CRITICAL (85-100): Passwords, API keys, JWT secrets, auth tokens, private keys, DB credentials, bank/UPI/payment credentials, or govt IDs.

Respond ONLY with valid JSON:
{
  "status": "<SAFE|PENDING_ADMIN_REVIEW|REVIEW_REQUIRED>",
  "risk_level": "<LOW|MEDIUM|HIGH|CRITICAL>",
  "riskScore": <0-100>,
  "confidence": <0-100>,
  "flags": ["<flag>"],
  "detections": [
    { "category": "<CATEGORY>", "masked_value": "<MASKED_VALUE>", "location": "<Message text or Combined across messages>" }
  ],
  "delivery_action": "<ALLOW|HOLD>",
  "admin_review_required": <true|false>,
  "reason": "<1-3 sentence explanation without repeating raw secrets>"
}`;

  try {
    const model = getTextModel();
    const result = await model.generateContent(prompt);
    const parsed = parseGeminiJson(result.response.text());

    return enforceDeliveryPolicy({
      contentType: context.contentType || "MESSAGE",
      preDetections: mergedPreDetections,
      llmResult: {
        ...parsed,
        analysis_complete: true,
        flags: [...new Set([...(parsed.flags || []), ...mergedPreFlags])],
        rawResponse: parsed,
      },
    });
  } catch (err) {
    console.error("[MessageAnalysisAgent] Gemini error:", err.message);
    return enforceDeliveryPolicy({
      contentType: context.contentType || "MESSAGE",
      preDetections: mergedPreDetections,
      analysisFailed: true,
      failureReason: `AI analysis error (${err.message}). Content held for administrator review.`,
    });
  }
}

module.exports = { analyseMessage, preScan, detectKnownNames, correlateSplitMessages, isTrivialHarmlessMessage };
