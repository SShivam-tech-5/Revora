/**
 * AI Invitation Orchestration Agent
 *
 * Coordinates the automated developer invitation workflow:
 *  1. Validates the email address
 *  2. Checks existing user accounts & project team membership
 *  3. Prevents duplicate active invitations & unauthorized role assignment
 *  4. Generates a secure hashed token & associates project/team
 *  5. Delegates actual email sending to the backend Node.js SMTP service
 *  6. Logs audit trail & notifies admin of delivery success or failure
 */

const User       = require("../../src/models/User");
const Project    = require("../../src/models/Project");
const Invitation = require("../../src/models/Invitation");
const ApiError   = require("../../src/utils/apiError");
const ActivityLog = require("../models/ActivityLog");
const { generateText, parseGeminiJson, isAiAvailable } = require("../config/gemini");
const { sendReliableNotification } = require("../../src/services/notificationService");
const {
  createDeveloperInvitation,
  resendDeveloperInvitation,
} = require("../../src/services/invitationService");

const EMAIL_REGEX = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

async function generateAiInvitationCopy({ projectName, projectDescription, inviterName, isExistingUser, expiresHours }) {
  if (!isAiAvailable()) return null;
  const prompt = `Draft a natural, concise, genuine-sounding person-to-person developer collaboration email for Revora.

DETAILS:
- Sender Name: ${inviterName || "Shivam Verma"}
- Project / Team: ${projectName || "Revora Team"}
- Project Context: ${projectDescription || "Software engineering & project collaboration"}
- Recipient Type: ${isExistingUser ? "Existing developer joining a new project" : "New developer joining the workspace"}
- Role: Developer
- Valid Window: ${expiresHours} hours

IMPORTANT DELIVERABILITY RULES:
- Write naturally like a real engineering lead emailing a teammate (avoid marketing hype, exclamation marks, all-caps, or phrases like "URGENT", "ACT NOW", "CLICK HERE", "SECURITY WARNING", "SINGLE-USE TOKEN").
- Do NOT include any URLs, passwords, or tokens.
- Return ONLY valid JSON:
{
  "subject": "<natural concise subject like 'Collaborating on Revora project', max 75 chars>",
  "headline": "<short clean heading, max 55 chars>",
  "intro": "<2 short natural sentences from the sender inviting the developer>",
  "onboardingNote": "<1 plain sentence explaining how to finish joining>"
}`;

  try {
    const raw = await generateText(prompt);
    const parsed = parseGeminiJson(raw);
    if (!parsed?.subject || !parsed?.intro) return null;
    return {
      subject:        String(parsed.subject).slice(0, 120),
      headline:       String(parsed.headline || "You're invited to Revora").slice(0, 100),
      intro:          String(parsed.intro).slice(0, 600),
      onboardingNote: String(parsed.onboardingNote || "").slice(0, 400),
    };
  } catch (err) {
    console.warn("[InvitationAgent] Gemini email copy fallback:", err.message);
    return null;
  }
}

async function orchestrateDeveloperInvite({ email, projectId = null, adminUser, io, clientUrl = null }) {
  const normalizedEmail = String(email || "").toLowerCase().trim();
  if (!normalizedEmail || !EMAIL_REGEX.test(normalizedEmail)) {
    throw new ApiError(400, "Please provide a valid developer email address");
  }

  // Validate project if specified (and check 1-12 developer capacity)
  let targetProject = null;
  if (projectId) {
    targetProject = await Project.findById(projectId);
    if (!targetProject) throw new ApiError(404, "Selected project not found");
    if ((targetProject.developers || []).length >= 12) {
      throw new ApiError(400, "This project already has the maximum of 12 developers");
    }
  }

  // Check if email already belongs to an existing user
  const existingUser = await User.findOne({ email: normalizedEmail }).select("role isActive name publicUserId");
  let isExistingUser = false;

  if (existingUser) {
    if (existingUser.role !== "developer") {
      throw new ApiError(
        409,
        `This email belongs to an existing ${existingUser.role} account and cannot be assigned the developer role`
      );
    }
    if (!existingUser.isActive) {
      throw new ApiError(409, "This developer account is currently deactivated");
    }
    if (targetProject) {
      const alreadyOnTeam = targetProject.developers.some((id) => id.equals(existingUser._id));
      if (alreadyOnTeam) {
        throw new ApiError(409, "This developer is already a member of the selected project team");
      }
    } else {
      throw new ApiError(
        409,
        "A developer account with this email already exists. Select a specific project to invite them to that project team."
      );
    }
    isExistingUser = true;
  }

  // Prevent duplicate active pending invitations for same email + project
  const existingInvite = await Invitation.findOne({
    email:      normalizedEmail,
    project:    targetProject ? targetProject._id : null,
    acceptedAt: null,
    revokedAt:  null,
    expiresAt:  { $gt: new Date() },
  });
  if (existingInvite) {
    throw new ApiError(409, "An active pending invitation already exists for this email");
  }

  const expiresHours = Number(process.env.INVITE_EXPIRES_HOURS || 48);
  const aiCopy = await generateAiInvitationCopy({
    projectName:        targetProject?.name || null,
    projectDescription: targetProject?.description || null,
    inviterName:        adminUser.name,
    isExistingUser,
    expiresHours,
  });

  const result = await createDeveloperInvitation({
    email:          normalizedEmail,
    invitedBy:      adminUser._id,
    inviterName:    adminUser.name,
    projectId:      targetProject ? targetProject._id : null,
    isExistingUser,
    clientUrl,
    aiCopy,
  });

  await ActivityLog.create({
    action:      result.emailDelivered ? "ai_developer_invite_sent" : "ai_developer_invite_email_failed",
    performedBy: adminUser._id,
    targetType:  "Invitation",
    targetId:    result.invitation._id,
    details: {
      email:          normalizedEmail,
      projectId:      targetProject?._id || null,
      projectName:    result.projectName,
      isExistingUser,
      emailDelivered: result.emailDelivered,
      emailError:     result.emailError,
      expiresAt:      result.invitation.expiresAt,
    },
  }).catch(() => {});

  const adminMsg = result.emailDelivered
    ? `Developer invitation sent to ${normalizedEmail}${result.projectName ? ` for "${result.projectName}"` : ""}.`
    : `Invitation created for ${normalizedEmail}, but email delivery failed: ${result.emailError}`;

  await sendReliableNotification({
    io,
    recipient:        adminUser._id,
    type:             result.emailDelivered ? "invite_sent" : "invite_failed",
    title:            result.emailDelivered ? "Developer Invitation Sent" : "Invitation Email Delivery Failed",
    message:          adminMsg,
    project:          targetProject?._id || null,
    relatedMessageId: result.invitation._id.toString(),
    reason:           result.emailError || null,
  }).catch(() => {});

  return result;
}

async function orchestrateResendInvite({ invitationId, adminUser, io, clientUrl = null }) {
  const invitation = await Invitation.findById(invitationId);
  if (!invitation) throw new ApiError(404, "Invitation not found");
  if (invitation.acceptedAt) throw new ApiError(400, "Cannot resend an already accepted invitation");
  if (invitation.revokedAt) throw new ApiError(400, "Cannot resend a revoked invitation");

  const project = invitation.project
    ? await Project.findById(invitation.project).select("name description").lean()
    : null;

  const expiresHours = Number(process.env.INVITE_EXPIRES_HOURS || 48);
  const aiCopy = await generateAiInvitationCopy({
    projectName:        project?.name || null,
    projectDescription: project?.description || null,
    inviterName:        adminUser.name,
    isExistingUser:     invitation.isExistingUser,
    expiresHours,
  });

  const result = await resendDeveloperInvitation({
    invitation,
    inviterName: adminUser.name,
    clientUrl,
    aiCopy,
  });

  await ActivityLog.create({
    action:      result.emailDelivered ? "ai_developer_invite_resent" : "ai_developer_invite_resend_failed",
    performedBy: adminUser._id,
    targetType:  "Invitation",
    targetId:    invitation._id,
    details: {
      email:          invitation.email,
      emailDelivered: result.emailDelivered,
      emailError:     result.emailError,
      expiresAt:      invitation.expiresAt,
    },
  }).catch(() => {});

  await sendReliableNotification({
    io,
    recipient: adminUser._id,
    type:      result.emailDelivered ? "invite_sent" : "invite_failed",
    title:     result.emailDelivered ? "Invitation Resent" : "Resend Email Failed",
    message:   result.emailDelivered
      ? `Invitation resent to ${invitation.email}.`
      : `Failed to resend invitation to ${invitation.email}: ${result.emailError}`,
    project:   invitation.project || null,
  }).catch(() => {});

  return result;
}

module.exports = { orchestrateDeveloperInvite, orchestrateResendInvite };
