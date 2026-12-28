const User = require("../models/User");
const Invitation = require("../models/Invitation");
const ReactivationRequest = require("../models/ReactivationRequest");
const Project = require("../models/Project");
const Task = require("../models/Task");
const Feedback = require("../models/Feedback");
const ApiError = require("../utils/apiError");
const { generatePublicId } = require("../utils/publicId");
const { logActivity } = require("../services/activityService");
const { sendMail, verifyMailConnection } = require("../config/mail");
const { buildTestEmail } = require("../services/emailTemplateService");
const { sendAdminEmailNotifications } = require("../services/notificationService");
const { resolveClientUrl, getPrimaryClientUrl } = require("../config/urls");
const {
  computeInvitationStatus,
  hashToken,
} = require("../services/invitationService");
const {
  orchestrateDeveloperInvite,
  orchestrateResendInvite,
} = require("../../ai-agent/agents/invitationAgent");
const ActivityLog = require("../../ai-agent/models/ActivityLog");

async function dashboard(req, res) {
  const [users, projects, tasks, feedback] = await Promise.all([
    User.countDocuments(),
    Project.countDocuments(),
    Task.countDocuments({ status: { $ne: "done" } }),
    Feedback.countDocuments({ status: "open" })
  ]);

  const [clients, developers, admins] = await Promise.all([
    User.countDocuments({ role: "client", isActive: true }),
    User.countDocuments({ role: "developer", isActive: true }),
    User.countDocuments({ role: "admin", isActive: true })
  ]);

  res.json({
    success: true,
    data: {
      users, projects, pendingTasks: tasks, openFeedback: feedback,
      activeClients: clients, activeDevelopers: developers, activeAdmins: admins
    }
  });
}

async function listUsers(req, res) {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === "true";

  const users = await User.find(filter)
    .select("-password -refreshToken")
    .sort({ createdAt: -1 });

  res.json({ success: true, data: users });
}

async function createAdmin(req, res) {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    throw new ApiError(400, "name, email and password are required");
  }

  const normalizedEmail = email.toLowerCase().trim();
  if (await User.exists({ email: normalizedEmail })) {
    throw new ApiError(409, "Email already registered");
  }

  const admin = await User.create({
    publicUserId: generatePublicId("ADM"),
    name,
    email: normalizedEmail,
    password,
    role: "admin"
  });

  res.status(201).json({
    success: true,
    data: {
      id: admin._id,
      publicUserId: admin.publicUserId,
      name: admin.name,
      email: admin.email,
      role: admin.role
    }
  });
}

async function inviteDeveloper(req, res) {
  const { email, projectId } = req.body;
  if (!email) throw new ApiError(400, "email is required");

  const result = await orchestrateDeveloperInvite({
    email,
    projectId: projectId || null,
    adminUser: req.user,
    io:        req.app.get("io"),
    clientUrl: resolveClientUrl(req),
  });

  res.status(201).json({
    success: true,
    message: result.emailDelivered
      ? "Developer invitation sent by email"
      : "Invitation created, but email delivery failed",
    data: {
      invitationId:   result.invitation._id,
      email:          result.invitation.email,
      projectId:      result.invitation.project || null,
      projectName:    result.projectName || null,
      isExistingUser: result.invitation.isExistingUser,
      status:         computeInvitationStatus(result.invitation),
      emailStatus:    result.invitation.emailStatus,
      emailDelivered: result.emailDelivered,
      emailError:     result.emailError,
      expiresAt:      result.invitation.expiresAt,
      createdAt:      result.invitation.createdAt,
      inviteUrl:      process.env.NODE_ENV === "production" ? undefined : result.inviteUrl,
    }
  });
}

async function listInvitations(req, res) {
  const invitations = await Invitation.find({})
    .populate("project",   "name")
    .populate("invitedBy", "name publicUserId")
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  const data = invitations.map((inv) => ({
    ...inv,
    status: computeInvitationStatus(inv),
  }));

  res.json({ success: true, data });
}

async function resendInvitation(req, res) {
  const result = await orchestrateResendInvite({
    invitationId: req.params.id,
    adminUser:    req.user,
    io:           req.app.get("io"),
    clientUrl:    resolveClientUrl(req),
  });

  res.json({
    success: true,
    message: result.emailDelivered
      ? "Invitation email resent"
      : "Invitation refreshed, but email delivery failed",
    data: {
      invitationId:   result.invitation._id,
      status:         computeInvitationStatus(result.invitation),
      emailStatus:    result.invitation.emailStatus,
      emailDelivered: result.emailDelivered,
      emailError:     result.emailError,
      expiresAt:      result.invitation.expiresAt,
      inviteUrl:      process.env.NODE_ENV === "production" ? undefined : result.inviteUrl,
    },
  });
}

async function revokeInvitation(req, res) {
  const invitation = await Invitation.findById(req.params.id);
  if (!invitation) throw new ApiError(404, "Invitation not found");
  if (invitation.acceptedAt) throw new ApiError(400, "Cannot revoke an already accepted invitation");
  if (invitation.revokedAt) throw new ApiError(400, "Invitation is already revoked");

  invitation.revokedAt = new Date();
  await invitation.save();

  await ActivityLog.create({
    action:      "admin_developer_invite_revoked",
    performedBy: req.user._id,
    targetType:  "Invitation",
    targetId:    invitation._id,
    details:     { email: invitation.email },
  }).catch(() => {});

  res.json({
    success: true,
    message: "Invitation revoked",
    data:    { invitationId: invitation._id, status: "Revoked" },
  });
}

async function verifyDeveloperInvitation(req, res) {
  const token = req.params.token || req.query.token;
  if (!token) throw new ApiError(400, "Invitation token is required");

  const invitation = await Invitation.findOne({ tokenHash: hashToken(token) })
    .populate("project", "name")
    .lean();

  if (!invitation) throw new ApiError(404, "Invalid invitation link");

  const status = computeInvitationStatus(invitation);
  if (status === "Revoked") {
    throw new ApiError(400, "This invitation has been revoked by an administrator");
  }
  if (status === "Accepted") {
    throw new ApiError(400, "This invitation has already been accepted");
  }
  if (status === "Expired") {
    throw new ApiError(400, "This invitation has expired. Please ask an administrator to resend it");
  }

  const existingUser = await User.findOne({ email: invitation.email }).select("role isActive name").lean();
  if (existingUser && existingUser.role !== "developer") {
    throw new ApiError(409, `Account with ${invitation.email} has role ${existingUser.role} and cannot accept a developer invite`);
  }

  res.json({
    success: true,
    data: {
      valid:          true,
      status,
      email:          invitation.email,
      role:           invitation.role,
      projectName:    invitation.project?.name || null,
      isExistingUser: Boolean(existingUser),
      existingName:   existingUser?.name || null,
      expiresAt:      invitation.expiresAt,
    },
  });
}

async function acceptDeveloperInvitation(req, res) {
  const token = req.params.token || req.body.token;
  const { name, password } = req.body;

  if (!token) throw new ApiError(400, "Invitation token is required");

  const tokenHash = hashToken(token);
  const invitation = await Invitation.findOne({ tokenHash }).select("+tokenHash");
  if (!invitation) throw new ApiError(400, "Invalid invitation link");

  if (invitation.revokedAt) {
    throw new ApiError(400, "This invitation has been revoked");
  }
  if (invitation.acceptedAt) {
    throw new ApiError(400, "This invitation has already been accepted");
  }
  if (new Date(invitation.expiresAt) <= new Date()) {
    throw new ApiError(400, "This invitation has expired");
  }
  if (invitation.role !== "developer") {
    throw new ApiError(403, "Unauthorized role assignment");
  }

  const email = invitation.email;
  const existingUser = await User.findOne({ email }).select("+password");

  let developer;
  if (existingUser) {
    if (existingUser.role !== "developer") {
      throw new ApiError(409, "Existing account cannot be reassigned to developer role");
    }
    if (!existingUser.isActive) {
      throw new ApiError(403, "Developer account is deactivated. Contact an administrator");
    }
    if (!password) {
      throw new ApiError(400, "Please enter your existing account password to accept this invitation");
    }
    const validPass = await existingUser.comparePassword(password);
    if (!validPass) {
      throw new ApiError(401, "Incorrect password for existing developer account");
    }
    developer = existingUser;
  } else {
    if (!name || !password) {
      throw new ApiError(400, "name and password are required");
    }
    if (String(password).length < 8) {
      throw new ApiError(400, "Password must be at least 8 characters");
    }
    developer = await User.create({
      publicUserId:          generatePublicId("DEV"),
      name:                  String(name).trim(),
      email,
      password,
      role:                  "developer",
      isActive:              true,
      lastProjectActivityAt: new Date(),
    });
  }

  // Atomically mark accepted so token can NEVER be reused
  const claimed = await Invitation.findOneAndUpdate(
    {
      _id:        invitation._id,
      acceptedAt: null,
      revokedAt:  null,
      expiresAt:  { $gt: new Date() },
    },
    {
      $set: {
        acceptedAt: new Date(),
        acceptedBy: developer._id,
      },
    },
    { new: true }
  );

  if (!claimed) {
    throw new ApiError(400, "Invitation was already used, revoked, or expired");
  }

  // Associate developer with invited project/team if present
  let joinedProjectName = null;
  if (invitation.project) {
    const project = await Project.findById(invitation.project);
    if (project && !project.developers.some((id) => id.equals(developer._id))) {
      if (project.developers.length < 12) {
        project.developers.push(developer._id);
        await project.save();
        joinedProjectName = project.name;
        await logActivity(project._id, developer._id, "Developer joined via invitation", {
          developerId: developer._id,
        }).catch(() => {});
      }
    } else if (project) {
      joinedProjectName = project.name;
    }
  }

  await ActivityLog.create({
    action:      "developer_invitation_accepted",
    performedBy: developer._id,
    targetType:  "Invitation",
    targetId:    invitation._id,
    details: {
      email,
      isExistingUser: Boolean(existingUser),
      projectId:      invitation.project || null,
      projectName:    joinedProjectName,
    },
  }).catch(() => {});

  setImmediate(() => {
    const clientUrl = getPrimaryClientUrl();
    sendAdminEmailNotifications({
      title:     "Developer Invitation Accepted",
      summary:   `${developer.name} (${developer.publicUserId}) accepted a developer invitation.`,
      details:   [
        `Email: ${developer.email}`,
        `Project: ${joinedProjectName || "Revora Developer Team"}`,
        `Type: ${existingUser ? "Existing developer" : "New developer account"}`,
      ],
      severity:    "INFO",
      actionUrl:   `${clientUrl}/admin/invite`,
      actionLabel: "View Invitations",
    }).catch(() => {});
  });

  res.status(existingUser ? 200 : 201).json({
    success: true,
    message: existingUser
      ? "Invitation accepted using your existing developer account"
      : "Developer account created and activated",
    data: {
      id:             developer._id,
      publicUserId:   developer.publicUserId,
      name:           developer.name,
      email:          developer.email,
      role:           developer.role,
      isExistingUser: Boolean(existingUser),
      projectName:    joinedProjectName,
    }
  });
}

async function setUserStatus(req, res) {
  const { isActive } = req.body;
  const user = await User.findById(req.params.id);

  if (!user) throw new ApiError(404, "User not found");
  if (user._id.equals(req.user._id) && isActive === false) {
    throw new ApiError(400, "You cannot deactivate your own admin account");
  }

  user.isActive = Boolean(isActive);
  user.deactivatedAt = user.isActive ? null : new Date();

  if (!user.isActive) user.refreshToken = undefined;

  await user.save({ validateBeforeSave: false });

  res.json({ success: true, message: user.isActive ? "User activated" : "User deactivated" });
}

async function listReactivationRequests(req, res) {
  const requests = await ReactivationRequest.find({ status: "pending" })
    .populate("user", "name email publicUserId role")
    .sort({ createdAt: -1 });

  res.json({ success: true, data: requests });
}

async function approveReactivation(req, res) {
  const request = await ReactivationRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, "Request not found");
  if (request.status !== "pending") throw new ApiError(400, "Request already reviewed");

  const user = await User.findById(request.user);
  if (!user) throw new ApiError(404, "Client not found");

  user.isActive = true;
  user.deactivatedAt = null;
  user.lastProjectActivityAt = new Date();
  await user.save({ validateBeforeSave: false });

  request.status = "approved";
  request.reviewedBy = req.user._id;
  request.reviewedAt = new Date();
  await request.save();

  res.json({ success: true, message: "Client account reactivated" });
}

async function rejectReactivation(req, res) {
  const request = await ReactivationRequest.findById(req.params.id);
  if (!request) throw new ApiError(404, "Request not found");
  if (request.status !== "pending") throw new ApiError(400, "Request already reviewed");

  request.status = "rejected";
  request.reviewedBy = req.user._id;
  request.reviewedAt = new Date();
  await request.save();

  res.json({ success: true, message: "Reactivation request rejected" });
}

async function getEmailStatus(req, res) {
  const status = await verifyMailConnection();
  res.json({ success: true, data: status });
}

async function sendTestEmail(req, res) {
  const targetEmail = String(req.body?.to || req.user.email || "").trim().toLowerCase();
  if (!targetEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
    throw new ApiError(400, "Please provide a valid recipient email address");
  }

  const verify = await verifyMailConnection();
  if (!verify.verified) {
    throw new ApiError(502, verify.error || "SMTP verification failed");
  }

  const mail = buildTestEmail({ adminName: req.user.name, timestamp: new Date() });
  const result = await sendMail({
    to:      targetEmail,
    subject: mail.subject,
    text:    mail.text,
    html:    mail.html,
  });

  res.json({
    success: true,
    message: `Test email delivered to ${targetEmail}`,
    data: {
      to:        targetEmail,
      messageId: result.messageId,
      accepted:  result.accepted,
    },
  });
}

module.exports = {
  dashboard,
  listUsers,
  createAdmin,
  inviteDeveloper,
  listInvitations,
  resendInvitation,
  revokeInvitation,
  verifyDeveloperInvitation,
  acceptDeveloperInvitation,
  setUserStatus,
  listReactivationRequests,
  approveReactivation,
  rejectReactivation,
  getEmailStatus,
  sendTestEmail
};
