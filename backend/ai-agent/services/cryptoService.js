/**
 * Encryption Service for Sensitive Stored Content
 *
 * Uses AES-256-GCM to encrypt raw pending message content at rest so sensitive
 * text is never stored in plaintext inside SecurityAlert / AIAnalysis records,
 * and can be permanently wiped upon admin rejection.
 */

const crypto = require("crypto");

const PREFIX = "enc:v1:";

function getEncryptionKey() {
  const secret =
    process.env.AI_ENCRYPTION_KEY ||
    process.env.JWT_ACCESS_SECRET ||
    "revora-dev-fallback-key-change-in-prod";
  return crypto.createHash("sha256").update(String(secret)).digest();
}

function encryptText(plaintext) {
  if (!plaintext) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64")}:${tag.toString("base64")}:${encrypted.toString("base64")}`;
}

function decryptText(payload) {
  if (!payload) return "";
  if (!String(payload).startsWith(PREFIX)) return String(payload);
  try {
    const raw = String(payload).slice(PREFIX.length);
    const [ivB64, tagB64, dataB64] = raw.split(":");
    if (!ivB64 || !tagB64 || !dataB64) return "";
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      getEncryptionKey(),
      Buffer.from(ivB64, "base64")
    );
    decipher.setAuthTag(Buffer.from(tagB64, "base64"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, "base64")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return "";
  }
}

module.exports = { encryptText, decryptText };
