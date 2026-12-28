/**
 * Smart Redaction & Masking Service
 *
 * Masks sensitive values for safe admin/audit display and creates suggested
 * redacted text copies so senders can review and resubmit clean content.
 */

function maskMiddle(str, keepStart = 2, keepEnd = 2) {
  const s = String(str || "");
  if (s.length <= keepStart + keepEnd) return "*".repeat(Math.max(4, s.length));
  return `${s.slice(0, keepStart)}${"*".repeat(Math.min(8, s.length - keepStart - keepEnd))}${s.slice(-keepEnd)}`;
}

function maskEmail(email) {
  const [local, domain] = String(email || "").split("@");
  if (!domain) return maskMiddle(email, 1, 2);
  const maskedLocal = local.length <= 2 ? `${local[0] || "*"}***` : `${local[0]}***${local.slice(-1)}`;
  return `${maskedLocal}@${domain}`;
}

function maskPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 4) return "******";
  return `******${digits.slice(-4)}`;
}

function maskName(name) {
  return String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => (part.length <= 2 ? `${part[0] || "*"}*` : `${part[0]}${"*".repeat(Math.min(6, part.length - 1))}`))
    .join(" ");
}

function maskValue(value, category) {
  if (!value) return "[REDACTED]";
  const cat = String(category || "").toUpperCase();
  if (cat.includes("EMAIL")) return maskEmail(value);
  if (cat.includes("PHONE") || cat.includes("WHATSAPP")) return maskPhone(value);
  if (cat.includes("FULL_NAME") || cat.includes("NAME")) return maskName(value);
  if (cat.includes("CONTACT")) return maskMiddle(value, 2, 1);
  if (cat.includes("API_KEY") || cat.includes("SECRET") || cat.includes("PASSWORD") || cat.includes("TOKEN") || cat.includes("PRIVATE_KEY")) {
    return `${String(value).slice(0, 3)}******[REDACTED]`;
  }
  if (cat.includes("UPI")) {
    const [u, bank] = String(value).split("@");
    return bank ? `${u.slice(0, 2)}***@${bank}` : maskMiddle(value, 2, 2);
  }
  if (cat.includes("BANK") || cat.includes("CARD") || cat.includes("GOVT")) {
    return maskPhone(value);
  }
  return maskMiddle(value, 2, 2);
}

const REDACTION_RULES = [
  { category: "PRIVATE_KEY", regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, label: "[REDACTED_PRIVATE_KEY]" },
  { category: "JWT_TOKEN", regex: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, label: "[REDACTED_JWT]" },
  { category: "API_KEY", regex: /\b(?:sk-[A-Za-z0-9]{16,}|AIza[0-9A-Za-z\-_]{25,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|AQ\.[A-Za-z0-9._-]{20,})\b/g, label: "[REDACTED_API_KEY]" },
  { category: "DB_CREDENTIAL", regex: /\b(?:mongodb(?:\+srv)?|postgres(?:ql)?|mysql|redis):\/\/[^\s"']+/gi, label: "[REDACTED_DB_URI]" },
  { category: "CREDENTIAL", regex: /\b(password|passwd|pwd|secret|api[_-]?key|access[_-]?token|auth[_-]?code|otp)\s*[:=]\s*["']?[^\s"',;]{4,}["']?/gi, label: "$1=[REDACTED]" },
  { category: "EMAIL", regex: /\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b/g, label: "[REDACTED_EMAIL]" },
  { category: "UPI_ID", regex: /\b[a-zA-Z0-9.\-_]{2,}@(?:oksbi|okaxis|okicici|okhdfcbank|ybl|ibl|axl|paytm|upi|apl)\b/gi, label: "[REDACTED_UPI]" },
  { category: "PHONE_NUMBER", regex: /(?<!\w)(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,4}\)?[\s.-]?)\d{3,4}[\s.-]?\d{4}(?!\w)/g, label: "[REDACTED_PHONE]" },
  { category: "SOCIAL_HANDLE", regex: /(^|\s)@[a-zA-Z0-9_]{3,}\b/g, label: "$1[REDACTED_HANDLE]" },
  {
    category: "FULL_NAME",
    regex: /\b(my\s+(?:real\s+|full\s+|actual\s+|first\s+|last\s+)?name(?:'s|\s+is|\s*[:=])|mera\s+naam|naam\s+(?:hai|is)|call\s+me(?:\s+by)?|myself)\s+([A-Za-z][A-Za-z.'-]{1,24}(?:\s+[A-Za-z][A-Za-z.'-]{1,24}){0,2})/gi,
    label: "$1 [REDACTED_NAME]",
  },
  {
    category: "PERSONAL_INFO",
    regex: /\b(i\s+live\s+in|i\s+am\s+from|i['’]m\s+from|my\s+(?:address|location|city|hometown|age)\s+is|date\s+of\s+birth\s*(?:is|:))\s+([^\n,.!?]{2,40})/gi,
    label: "$1 [REDACTED_PERSONAL_INFO]",
  },
  { category: "EXTERNAL_URL", regex: /https?:\/\/(?!(?:[a-z0-9-]+\.)?revora\.|localhost|127\.0\.0\.1)[^\s]+/gi, label: "[REDACTED_LINK]" },
];

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function redactText(text, knownNames = []) {
  if (!text) return "";
  let out = String(text);
  for (const rule of REDACTION_RULES) {
    out = out.replace(rule.regex, rule.label);
  }
  for (const fullName of knownNames || []) {
    const clean = String(fullName || "").trim();
    if (clean.split(/\s+/).length >= 2) {
      out = out.replace(new RegExp(`\\b${escapeRegex(clean)}\\b`, "gi"), "[REDACTED_NAME]");
    }
  }
  return out;
}

module.exports = { maskValue, redactText, maskEmail, maskPhone, maskName };
