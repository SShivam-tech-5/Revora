/**
 * Responsive HTML Email Template Builder for Revora
 *
 * All transactional & notification emails share a consistent mobile-friendly
 * Revora-branded layout.
 */

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapRevoraLayout({
  badge = "NOTIFICATION",
  badgeColor = "#60a5fa",
  title,
  greeting,
  bodyHtml,
  ctaUrl,
  ctaLabel,
  footerNote = "Sent securely by Revora. Please do not reply with passwords or sensitive credentials.",
}) {
  const safeTitle = escapeHtml(title);
  const safeBadge = escapeHtml(badge);
  const safeGreeting = greeting ? `<p style="margin:0 0 14px;font-size:14px;color:#334155;">${escapeHtml(greeting)}</p>` : "";
  const buttonHtml = ctaUrl && ctaLabel
    ? `<div style="text-align:center;margin:28px 0 20px;">
         <a href="${escapeHtml(ctaUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:13px 28px;border-radius:10px;">
           ${escapeHtml(ctaLabel)}
         </a>
       </div>
       <p style="margin:14px 0 6px;font-size:12px;color:#64748b;">Or copy and paste this link into your browser:</p>
       <p style="margin:0;word-break:break-all;font-size:12px;color:#2563eb;font-family:monospace;">${escapeHtml(ctaUrl)}</p>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${safeTitle}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(15,23,42,0.06);">
          <tr>
            <td style="background:#0f172a;padding:22px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;border-radius:8px;background:#2563eb;color:#ffffff;font-weight:800;font-size:15px;vertical-align:middle;margin-right:10px;">R</span>
                    <span style="font-size:20px;font-weight:800;color:#ffffff;letter-spacing:-0.02em;vertical-align:middle;">Revora</span>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#1e293b;color:${badgeColor};font-size:10px;font-weight:700;letter-spacing:0.08em;font-family:monospace;">${safeBadge}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 14px;font-size:21px;font-weight:700;color:#0f172a;line-height:1.3;">${safeTitle}</h1>
              ${safeGreeting}
              <div style="font-size:14px;line-height:1.65;color:#475569;">
                ${bodyHtml}
              </div>
              ${buttonHtml}
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;font-size:11px;line-height:1.5;color:#94a3b8;text-align:center;">
              ${escapeHtml(footerNote)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildPasswordResetEmail({ name, resetUrl, expiresMinutes = 60 }) {
  const subject = "Reset your Revora password";
  const text = [
    `Hello ${name || "there"},`,
    "",
    "We received a request to reset your Revora account password.",
    `Open the link below to set a new password (valid for ${expiresMinutes} minutes):`,
    resetUrl,
    "",
    "If you did not request a password reset, you can safely ignore this email.",
  ].join("\n");

  const html = wrapRevoraLayout({
    badge:      "PASSWORD RESET",
    badgeColor: "#fbbf24",
    title:      "Reset your password",
    greeting:   `Hello ${name || "there"},`,
    bodyHtml: `
      <p style="margin:0 0 14px;">We received a request to reset the password for your Revora account.</p>
      <p style="margin:0 0 14px;">Click the button below to choose a new password. For your security, this link expires in <strong>${expiresMinutes} minutes</strong> and can only be used once.</p>
      <p style="margin:0;font-size:12px;color:#64748b;">If you did not request this reset, no changes have been made to your account.</p>
    `,
    ctaUrl:     resetUrl,
    ctaLabel:   "Reset Password",
  });

  return { subject, text, html };
}

function buildPasswordChangedEmail({ name, changedAt, loginUrl }) {
  const when = new Date(changedAt || Date.now()).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const subject = "Your Revora password was changed";
  const text = [
    `Hello ${name || "there"},`,
    "",
    `Your Revora account password was successfully updated on ${when}.`,
    "If you made this change, no further action is needed.",
    "If you did NOT authorize this change, please contact your Revora administrator immediately.",
    loginUrl ? `Sign in: ${loginUrl}` : "",
  ].filter(Boolean).join("\n");

  const html = wrapRevoraLayout({
    badge:      "SECURITY CONFIRMATION",
    badgeColor: "#34d399",
    title:      "Password updated successfully",
    greeting:   `Hello ${name || "there"},`,
    bodyHtml: `
      <p style="margin:0 0 14px;">Your Revora account password was changed on <strong>${escapeHtml(when)}</strong>.</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;margin:16px 0;font-size:13px;color:#334155;">
        If you made this change, you can sign in with your new password right away. If you did <strong>not</strong> perform this reset, contact your administrator immediately.
      </div>
    `,
    ctaUrl:     loginUrl,
    ctaLabel:   loginUrl ? "Sign in to Revora" : null,
  });

  return { subject, text, html };
}

function buildProjectNotificationEmail({ recipientName, projectName, title, summary, actionUrl, actionLabel = "Open Project" }) {
  const subject = `[Revora] ${projectName ? `${projectName}: ` : ""}${title}`;
  const text = [
    `Hello ${recipientName || "Team Member"},`,
    "",
    projectName ? `Project: ${projectName}` : "",
    title,
    "",
    summary,
    "",
    actionUrl ? `View in Revora: ${actionUrl}` : "",
  ].filter(Boolean).join("\n");

  const html = wrapRevoraLayout({
    badge:      "PROJECT UPDATE",
    badgeColor: "#60a5fa",
    title,
    greeting:   `Hello ${recipientName || "Team Member"},`,
    bodyHtml: `
      ${projectName ? `<p style="margin:0 0 12px;"><strong>Project:</strong> ${escapeHtml(projectName)}</p>` : ""}
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:14px 16px;font-size:13px;color:#334155;">
        ${escapeHtml(summary)}
      </div>
    `,
    ctaUrl:     actionUrl,
    ctaLabel:   actionLabel,
  });

  return { subject, text, html };
}

function buildAdminNotificationEmail({ adminName, title, summary, details = [], severity = "INFO", actionUrl, actionLabel = "Open Admin Dashboard" }) {
  const badgeColor = severity === "CRITICAL" || severity === "HIGH" ? "#f87171" : "#fbbf24";
  const subject = `[Revora Admin] ${title}`;
  const text = [
    `Hello ${adminName || "Admin"},`,
    "",
    title,
    summary,
    ...details.map((d) => `- ${d}`),
    "",
    actionUrl ? `Review in Revora: ${actionUrl}` : "",
  ].filter(Boolean).join("\n");

  const detailsHtml = details.length
    ? `<ul style="margin:12px 0 0;padding-left:18px;font-size:13px;color:#334155;">${details.map((d) => `<li>${escapeHtml(d)}</li>`).join("")}</ul>`
    : "";

  const html = wrapRevoraLayout({
    badge:      `ADMIN • ${severity}`,
    badgeColor,
    title,
    greeting:   `Hello ${adminName || "Administrator"},`,
    bodyHtml: `
      <p style="margin:0 0 12px;">${escapeHtml(summary)}</p>
      ${detailsHtml}
    `,
    ctaUrl:     actionUrl,
    ctaLabel:   actionLabel,
  });

  return { subject, text, html };
}

function buildTestEmail({ adminName, timestamp }) {
  const when = new Date(timestamp || Date.now()).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
  const subject = "Revora SMTP Test Email — Delivery Verified";
  const text = `Hello ${adminName || "Admin"},\n\nYour Revora Gmail SMTP configuration is working properly.\nVerified at: ${when}`;
  const html = wrapRevoraLayout({
    badge:      "SMTP VERIFIED",
    badgeColor: "#34d399",
    title:      "Revora Email System is Working",
    greeting:   `Hello ${adminName || "Administrator"},`,
    bodyHtml: `
      <p style="margin:0 0 14px;">This test email confirms that Nodemailer and Gmail SMTP are configured and delivering messages cleanly.</p>
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:14px 16px;font-size:13px;color:#166534;">
        <strong>Verified Timestamp:</strong> ${escapeHtml(when)}
      </div>
    `,
  });
  return { subject, text, html };
}

module.exports = {
  escapeHtml,
  wrapRevoraLayout,
  buildPasswordResetEmail,
  buildPasswordChangedEmail,
  buildProjectNotificationEmail,
  buildAdminNotificationEmail,
  buildTestEmail,
};
