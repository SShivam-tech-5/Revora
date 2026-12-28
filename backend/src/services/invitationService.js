const crypto = require("crypto");
const Invitation = require("../models/Invitation");
const Project = require("../models/Project");
const { sendMail } = require("../config/mail");
const { wrapRevoraLayout, escapeHtml } = require("./emailTemplateService");
const { getPrimaryClientUrl } = require("../config/urls");

function createRawToken() {
  return crypto.randomBytes(32).toString("hex");
}

function hashToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

function getInviteExpiryDate() {
  const hours = Number(process.env.INVITE_EXPIRES_HOURS || 48);
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

function computeInvitationStatus(inv) {
  if (!inv) return "Invalid";
  if (inv.revokedAt) return "Revoked";
  if (inv.acceptedAt) return "Accepted";
  if (new Date(inv.expiresAt) <= new Date()) return "Expired";
  return "Pending";
}

function buildInvitationEmail({ inviteUrl, projectName, inviterName, expiresAt, isExistingUser, aiCopy = null }) {
  const hours = Number(process.env.INVITE_EXPIRES_HOURS || 48);
  const teamLabel = projectName ? `${projectName} on Revora` : "Revora";
  const expiryStr = new Date(expiresAt).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const isLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(inviteUrl);

  const subject = aiCopy?.subject || (
    projectName
      ? `Invitation to collaborate on ${projectName}`
      : "Invitation to join the Revora engineering workspace"
  );

  const headline = aiCopy?.headline || `Collaborate on ${teamLabel}`;

  const intro = aiCopy?.intro || (
    isExistingUser
      ? `${inviterName || "Shivam Verma"} invited your existing developer account to collaborate on ${teamLabel}.`
      : `${inviterName || "Shivam Verma"} invited you to join ${teamLabel} as a Developer.`
  );

  const onboardingNote = aiCopy?.onboardingNote || (
    isExistingUser
      ? "Open the link below and sign in with your current password to join the project."
      : "Open the link below to set your name and password and activate your workspace access."
  );

  const text = [
    `Hi,`,
    "",
    intro,
    "",
    `Role: Developer`,
    `Project: ${projectName || "Revora Team"}`,
    `Valid until: ${expiryStr} (${hours} hours)`,
    "",
    onboardingNote,
    inviteUrl,
    "",
    `Best regards,`,
    inviterName || "Shivam Verma",
    "Revora",
  ].join("\n");

  // Clean, human-style HTML layout without heavy marketing badges or localhost button spam triggers
  const linkBlock = isLocalhost
    ? `<p style="margin:16px 0 8px;font-size:13px;color:#334155;">Open this link in your browser to accept:</p>
       <p style="margin:0 0 16px;font-size:13px;word-break:break-all;"><a href="${escapeHtml(inviteUrl)}" style="color:#2563eb;">${escapeHtml(inviteUrl)}</a></p>`
    : `<div style="margin:24px 0;">
         <a href="${escapeHtml(inviteUrl)}" style="display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px;padding:11px 22px;border-radius:8px;">Accept Invitation</a>
       </div>
       <p style="margin:0 0 16px;font-size:12px;color:#64748b;word-break:break-all;">Direct link: ${escapeHtml(inviteUrl)}</p>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:24px 12px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0f172a;">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:28px;">
    <p style="margin:0 0 12px;font-size:16px;font-weight:700;color:#0f172a;">${escapeHtml(headline)}</p>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(intro)}</p>
    <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px 16px;font-size:13px;line-height:1.6;color:#334155;margin-bottom:16px;">
      <div><strong>Role:</strong> Developer</div>
      <div><strong>Project:</strong> ${escapeHtml(projectName || "Revora Team")}</div>
      <div><strong>Valid Until:</strong> ${escapeHtml(expiryStr)}</div>
    </div>
    <p style="margin:0 0 8px;font-size:14px;line-height:1.6;color:#334155;">${escapeHtml(onboardingNote)}</p>
    ${linkBlock}
    <p style="margin:20px 0 0;font-size:13px;color:#475569;">Best regards,<br/>${escapeHtml(inviterName || "Shivam Verma")} · Revora</p>
  </div>
</body>
</html>`;

  return { subject, text, html };
}

function sanitiseMailError(err) {
  const msg = String(err?.message || "Email delivery failed");
  // Never leak credentials or raw auth strings
  return msg.replace(/([A-Za-z0-9._%+-]+:[^@\s]+@)/g, "***:***@").slice(0, 220);
}

async function deliverInvitationEmail({ invitation, rawToken, projectName, inviterName, clientUrl, aiCopy = null }) {
  const baseUrl = clientUrl || getPrimaryClientUrl();
  const inviteUrl = `${baseUrl.replace(/\/$/, "")}/accept-invite?token=${rawToken}`;

  const mailContent = buildInvitationEmail({
    inviteUrl,
    projectName,
    inviterName,
    expiresAt:      invitation.expiresAt,
    isExistingUser: invitation.isExistingUser,
    aiCopy,
  });

  try {
    const mailRes = await sendMail({
      to:      invitation.email,
      subject: mailContent.subject,
      text:    mailContent.text,
      html:    mailContent.html,
    });

    invitation.emailStatus = "sent";
    invitation.emailError = null;
    invitation.lastSentAt = new Date();
    await invitation.save();

    return { inviteUrl, emailDelivered: true, emailError: null, messageId: mailRes?.messageId || null, subject: mailContent.subject };
  } catch (err) {
    const safeError = sanitiseMailError(err);
    invitation.emailStatus = "failed";
    invitation.emailError = safeError;
    invitation.lastSentAt = new Date();
    await invitation.save();

    console.error(`[InvitationService] Email delivery failed for ${invitation.email}:`, safeError);
    return { inviteUrl, emailDelivered: false, emailError: safeError };
  }
}

async function createDeveloperInvitation({ email, invitedBy, inviterName, projectId = null, isExistingUser = false, clientUrl = null, aiCopy = null }) {
  const rawToken = createRawToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = getInviteExpiryDate();

  let projectName = null;
  if (projectId) {
    const p = await Project.findById(projectId).select("name").lean();
    projectName = p?.name || null;
  }

  const invitation = await Invitation.create({
    email,
    role:           "developer",
    project:        projectId || null,
    tokenHash,
    invitedBy,
    isExistingUser,
    expiresAt,
    emailStatus:    "pending",
  });

  const delivery = await deliverInvitationEmail({
    invitation,
    rawToken,
    projectName,
    inviterName,
    clientUrl,
    aiCopy,
  });

  return {
    invitation,
    projectName,
    ...delivery,
  };
}

async function resendDeveloperInvitation({ invitation, inviterName, clientUrl = null, aiCopy = null }) {
  const rawToken = createRawToken();
  invitation.tokenHash = hashToken(rawToken);
  invitation.expiresAt = getInviteExpiryDate();
  await invitation.save();

  let projectName = null;
  if (invitation.project) {
    const p = await Project.findById(invitation.project).select("name").lean();
    projectName = p?.name || null;
  }

  const delivery = await deliverInvitationEmail({
    invitation,
    rawToken,
    projectName,
    inviterName,
    clientUrl,
    aiCopy,
  });

  return { invitation, projectName, ...delivery };
}

module.exports = {
  createDeveloperInvitation,
  resendDeveloperInvitation,
  computeInvitationStatus,
  hashToken,
  buildInvitationEmail,
};
