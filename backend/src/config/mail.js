const nodemailer = require("nodemailer");

let transporter = null;
let lastConfigKey = null;

function getMailConfig() {
  const host = (process.env.MAIL_HOST || "smtp.gmail.com").trim();
  const port = Number(process.env.MAIL_PORT || 587);
  const secure = String(process.env.MAIL_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = (process.env.MAIL_USER || "").trim();
  // Gmail App Passwords are 16 chars often copied with spaces ("xxxx xxxx xxxx xxxx")
  const pass = (process.env.MAIL_PASSWORD || "").replace(/\s+/g, "");
  const from = (process.env.MAIL_FROM || (user ? `Revora <${user}>` : "Revora <no-reply@revora.app>")).trim();
  return { host, port, secure, user, pass, from };
}

function isMailConfigured() {
  const cfg = getMailConfig();
  return Boolean(cfg.host && cfg.user && cfg.pass);
}

function maskEmailAddress(email) {
  const [local, domain] = String(email || "").split("@");
  if (!domain) return email ? "***" : "";
  return `${local.slice(0, 2)}***@${domain}`;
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

async function verifyMailConnection() {
  const cfg = getMailConfig();
  if (!isMailConfigured()) {
    return {
      configured: false,
      verified:   false,
      host:       cfg.host,
      port:       cfg.port,
      secure:     cfg.secure,
      userMasked: maskEmailAddress(cfg.user),
      error:      "Gmail SMTP is not configured. Set MAIL_HOST, MAIL_PORT, MAIL_USER, and MAIL_PASSWORD (Gmail App Password) in backend/.env.",
    };
  }

  try {
    const tx = getTransporter();
    await tx.verify();
    return {
      configured: true,
      verified:   true,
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
      host:       cfg.host,
      port:       cfg.port,
      secure:     cfg.secure,
      userMasked: maskEmailAddress(cfg.user),
      error:      safeError,
    };
  }
}

async function sendMail({ to, subject, text, html }) {
  if (!to || !String(to).includes("@")) {
    const err = new Error("Invalid recipient email address");
    err.code = "INVALID_RECIPIENT";
    throw err;
  }

  const tx = getTransporter();
  if (!tx) {
    const err = new Error("Gmail SMTP is not configured. Set MAIL_HOST, MAIL_USER, and MAIL_PASSWORD in backend/.env.");
    err.code = "MAIL_NOT_CONFIGURED";
    throw err;
  }

  const cfg = getMailConfig();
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
