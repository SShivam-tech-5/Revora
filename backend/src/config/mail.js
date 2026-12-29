const axios = require("axios");
const nodemailer = require("nodemailer");

let transporter = null;
let lastConfigKey = null;

function parseSender(rawFrom, fallbackEmail) {
  const value = String(rawFrom || "").trim();
  const match = value.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, "").trim(),
      email: match[2].trim(),
    };
  }
  if (value.includes("@")) {
    return { name: "Revora", email: value };
  }
  if (fallbackEmail && fallbackEmail.includes("@")) {
    return { name: "Revora", email: fallbackEmail.trim() };
  }
  return { name: "Revora", email: "" };
}

function getMailConfig() {
  const brevoApiKey = (process.env.BREVO_API_KEY || "").trim();
  const host = (process.env.MAIL_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.MAIL_PORT || 587);
  const secure = String(process.env.MAIL_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = (process.env.MAIL_USER || "").trim();
  // Gmail App Passwords are 16 chars often copied with spaces ("xxxx xxxx xxxx xxxx")
  const pass = (process.env.MAIL_PASSWORD || "").replace(/\s+/g, "");
  const from = (process.env.MAIL_FROM || (user ? `Revora <${user}>` : "Revora <no-reply@revora.app>")).trim();
  const provider = brevoApiKey ? "brevo" : "smtp";
  const sender = parseSender(process.env.MAIL_FROM, user);
  return { provider, brevoApiKey, host, port, secure, user, pass, from, sender };
}

function isMailConfigured() {
  const cfg = getMailConfig();
  if (cfg.provider === "brevo") {
    return Boolean(cfg.brevoApiKey && cfg.sender.email);
  }
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

function maskEmailAddress(email) {
  const [local, domain] = String(email || "").split("@");
  if (!domain) return email ? "***" : "";
  return `${local.slice(0, 2)}***@${domain}`;
}

function sanitiseBrevoError(err, apiKey) {
  const status = err?.response?.status;
  const apiMsg = err?.response?.data?.message || err?.response?.data?.code || "";
  let safe = String(apiMsg || err?.message || "Brevo API request failed");
  if (apiKey) safe = safe.split(apiKey).join("[REDACTED]");
  if (status === 401) {
    return "Brevo API authentication failed. Verify BREVO_API_KEY is a valid v3 API key.";
  }
  if (status === 400 && /sender|from/i.test(safe)) {
    return `Brevo sender rejected: ${safe}. Verify MAIL_FROM matches a verified sender in your Brevo account.`;
  }
  return (status ? `Brevo API error (${status}): ${safe}` : safe).slice(0, 260);
}

function sanitiseSmtpError(err) {
  const code = err?.code || "";
  const raw = String(err?.message || "SMTP delivery failed");
  const cfg = getMailConfig();
  let safe = raw;
  if (cfg.pass) safe = safe.split(cfg.pass).join("[REDACTED]");
  safe = safe.replace(/([A-Za-z0-9._%+-]+:[^@\s]+@)/g, "***:***@");

  if (code === "EAUTH" || /535|Invalid login|Username and Password not accepted/i.test(safe)) {
    if (cfg.host.includes("gmail")) {
      return "Gmail SMTP authentication failed. Verify MAIL_USER and your 16-character Gmail App Password in backend/.env.";
    }
    return `SMTP authentication failed for ${cfg.host}. Verify MAIL_USER and MAIL_PASSWORD match your SMTP provider credentials in backend/.env.`;
  }
  if (code === "ECONNECTION" || code === "ETIMEDOUT" || code === "ENOTFOUND") {
    return `Unable to connect to SMTP server (${cfg.host}:${cfg.port}). Check network/firewall and MAIL_HOST/MAIL_PORT.`;
  }
  return safe.slice(0, 260);
}

function getTransporter() {
  const cfg = getMailConfig();
  if (!cfg.host || !cfg.user || !cfg.pass) {
    return null;
  }

  const configKey = `${cfg.host}:${cfg.port}:${cfg.secure}:${cfg.user}:${cfg.pass.length}`;
  if (!transporter || lastConfigKey !== configKey) {
    transporter = nodemailer.createTransport({
      host:   cfg.host,
      port:   cfg.port,
      secure: cfg.secure, // false for port 587 (STARTTLS), true for port 465
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 10000,
      greetingTimeout:   10000,
      socketTimeout:     15000,
    });
    lastConfigKey = configKey;
  }

  return transporter;
}

async function verifyBrevoConnection(cfg) {
  if (!cfg.sender.email) {
    return {
      configured: false,
      verified:   false,
      provider:   "brevo",
      host:       "api.brevo.com",
      port:       443,
      secure:     true,
      userMasked: "",
      error:      "BREVO_API_KEY is set, but MAIL_FROM (or MAIL_USER) is missing. Set MAIL_FROM to a verified Brevo sender email.",
    };
  }

  try {
    await axios.get("https://api.brevo.com/v3/account", {
      headers: {
        "api-key": cfg.brevoApiKey,
        accept: "application/json",
      },
      timeout: 10000,
    });
    return {
      configured: true,
      verified:   true,
      provider:   "brevo",
      host:       "api.brevo.com",
      port:       443,
      secure:     true,
      userMasked: maskEmailAddress(cfg.sender.email),
      error:      null,
    };
  } catch (err) {
    const safeError = sanitiseBrevoError(err, cfg.brevoApiKey);
    console.error("[Mail] Brevo verify failed:", safeError);
    return {
      configured: true,
      verified:   false,
      provider:   "brevo",
      host:       "api.brevo.com",
      port:       443,
      secure:     true,
      userMasked: maskEmailAddress(cfg.sender.email),
      error:      safeError,
    };
  }
}

async function verifyMailConnection() {
  const cfg = getMailConfig();
  if (cfg.provider === "brevo") {
    return verifyBrevoConnection(cfg);
  }

  if (!isMailConfigured()) {
    return {
      configured: false,
      verified:   false,
      provider:   "smtp",
      host:       cfg.host,
      port:       cfg.port,
      secure:     cfg.secure,
      userMasked: maskEmailAddress(cfg.user),
      error:      "Email is not configured. Set BREVO_API_KEY + MAIL_FROM (recommended on Render Free) or MAIL_HOST, MAIL_PORT, MAIL_USER, and MAIL_PASSWORD.",
    };
  }

  try {
    const tx = getTransporter();
    await tx.verify();
    return {
      configured: true,
      verified:   true,
      provider:   "smtp",
      host:       cfg.host,
      port:       cfg.port,
      secure:     cfg.secure,
      userMasked: maskEmailAddress(cfg.user),
      error:      null,
    };
  } catch (err) {
    const safeError = sanitiseSmtpError(err);
    console.error("[Mail] SMTP verify failed:", safeError);
    return {
      configured: true,
      verified:   false,
      provider:   "smtp",
      host:       cfg.host,
      port:       cfg.port,
      secure:     cfg.secure,
      userMasked: maskEmailAddress(cfg.user),
      error:      safeError,
    };
  }
}

async function sendViaBrevo(cfg, { to, subject, text, html }) {
  if (!cfg.sender.email) {
    const err = new Error("MAIL_FROM (or MAIL_USER) must be set to a verified Brevo sender email.");
    err.code = "MAIL_NOT_CONFIGURED";
    throw err;
  }

  const recipient = String(to).trim();
  const payload = {
    sender: cfg.sender.name
      ? { name: cfg.sender.name, email: cfg.sender.email }
      : { email: cfg.sender.email },
    replyTo: { email: cfg.sender.email },
    to: [{ email: recipient }],
    subject,
    ...(html ? { htmlContent: html } : {}),
    ...(text ? { textContent: text } : {}),
  };

  try {
    const { data } = await axios.post("https://api.brevo.com/v3/smtp/email", payload, {
      headers: {
        "api-key": cfg.brevoApiKey,
        accept: "application/json",
        "content-type": "application/json",
      },
      timeout: 15000,
    });

    const messageId = data?.messageId || "";
    console.log(`[Mail:Brevo] Delivered "${subject}" to ${maskEmailAddress(recipient)} (${messageId || "OK"})`);

    return {
      sent:      true,
      messageId,
      response:  "Brevo API OK",
      accepted:  [recipient],
      rejected:  [],
    };
  } catch (err) {
    const safeError = sanitiseBrevoError(err, cfg.brevoApiKey);
    console.error(`[Mail:Brevo] Failed sending "${subject}" to ${maskEmailAddress(recipient)}:`, safeError);
    const wrapped = new Error(safeError);
    wrapped.code = err?.response?.status ? `BREVO_${err.response.status}` : (err.code || "BREVO_SEND_FAILED");
    throw wrapped;
  }
}

async function sendMail({ to, subject, text, html }) {
  if (!to || !String(to).includes("@")) {
    const err = new Error("Invalid recipient email address");
    err.code = "INVALID_RECIPIENT";
    throw err;
  }

  const cfg = getMailConfig();
  if (cfg.provider === "brevo") {
    return sendViaBrevo(cfg, { to, subject, text, html });
  }

  const tx = getTransporter();
  if (!tx) {
    const err = new Error("Email is not configured. Set BREVO_API_KEY + MAIL_FROM or MAIL_HOST, MAIL_USER, and MAIL_PASSWORD.");
    err.code = "MAIL_NOT_CONFIGURED";
    throw err;
  }

  try {
    const info = await tx.sendMail({
      from:    cfg.from,
      replyTo: cfg.user,
      to:      String(to).trim(),
      subject,
      text,
      html,
    });

    if (Array.isArray(info.rejected) && info.rejected.length > 0) {
      const rejErr = new Error(`Recipient rejected by SMTP server: ${info.rejected.join(", ")}`);
      rejErr.code = "RECIPIENT_REJECTED";
      throw rejErr;
    }

    console.log(`[Mail] Delivered "${subject}" to ${maskEmailAddress(to)} (${info.messageId}) -> ${info.response || "OK"}`);

    return {
      sent:      true,
      messageId: info.messageId,
      response:  info.response,
      accepted:  info.accepted || [to],
      rejected:  info.rejected || [],
    };
  } catch (err) {
    const safeError = sanitiseSmtpError(err);
    console.error(`[Mail] Failed sending "${subject}" to ${maskEmailAddress(to)}:`, safeError);
    const wrapped = new Error(safeError);
    wrapped.code = err.code || "SMTP_SEND_FAILED";
    throw wrapped;
  }
}

function resetTransporter() {
  transporter = null;
  lastConfigKey = null;
}

module.exports = {
  sendMail,
  verifyMailConnection,
  isMailConfigured,
  getMailConfig,
  resetTransporter,
  sanitiseSmtpError,
};
