const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ReactivationRequest = require("../models/ReactivationRequest");
const ApiError = require("../utils/apiError");
const { generatePublicId } = require("../utils/publicId");
const { signAccessToken, signRefreshToken } = require("../utils/tokens");
const { sendMail } = require("../config/mail");
const {
  buildPasswordResetEmail,
  buildPasswordChangedEmail,
} = require("../services/emailTemplateService");
const { sendAdminEmailNotifications } = require("../services/notificationService");
const { resolveClientUrl, getPrimaryClientUrl } = require("../config/urls");

function hashResetToken(token) {
  return crypto.createHash("sha256").update(String(token)).digest("hex");
}

async function registerClient(req, res) {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    throw new ApiError(400, "name, email and password are required");
  }

  const normalizedEmail = email.toLowerCase().trim();
  const exists = await User.findOne({ email: normalizedEmail });

  if (exists) throw new ApiError(409, "Email already registered");

  const user = await User.create({
    publicUserId: generatePublicId("CLT"),
    name,
    email: normalizedEmail,
    password,
    role: "client",
    lastProjectActivityAt: new Date()
  });

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshToken = refreshToken;
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  res.status(201).json({
    success: true,
    message: "Client account created",
    data: {
      user: {
        id: user._id,
        publicUserId: user.publicUserId,
        name: user.name,
        email: user.email,
        role: user.role,
        passwordChangedAt: user.passwordChangedAt,
      },
      accessToken,
      refreshToken
    }
  });
}

async function login(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ApiError(400, "email and password are required");
  }

  const user = await User.findOne({ email: email.toLowerCase().trim() })
    .select("+password +refreshToken");

  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (!user.isActive) {
    throw new ApiError(403, "ACCOUNT_INACTIVE", {
      publicUserId: user.publicUserId,
      message: "Contact admin with your User ID to request reactivation."
    });
  }

  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);

  user.refreshToken = refreshToken;
  user.lastLoginAt = new Date();
  await user.save({ validateBeforeSave: false });

  res.json({
    success: true,
    data: {
      user: {
        id: user._id,
        publicUserId: user.publicUserId,
        name: user.name,
        email: user.email,
        role: user.role,
        passwordChangedAt: user.passwordChangedAt,
      },
      accessToken,
      refreshToken
    }
  });
}

async function forgotPassword(req, res) {
  const normalizedEmail = String(req.body?.email || "").toLowerCase().trim();
  if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new ApiError(400, "Please provide a valid email address");
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    throw new ApiError(404, "This email is not registered with Revora.");
  }
  if (!user.isActive) {
    throw new ApiError(403, "This account is inactive. Please contact an administrator.");
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const expiresMinutes = Number(process.env.PASSWORD_RESET_EXPIRES_MINUTES || 60);
  user.passwordResetTokenHash = hashResetToken(rawToken);
  user.passwordResetExpiresAt = new Date(Date.now() + expiresMinutes * 60 * 1000);
  await user.save({ validateBeforeSave: false });

  const clientUrl = resolveClientUrl(req);
  const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;
  const mail = buildPasswordResetEmail({
    name: user.name,
    resetUrl,
    expiresMinutes,
  });

  try {
    await sendMail({
      to:      user.email,
      subject: mail.subject,
      text:    mail.text,
      html:    mail.html,
    });
  } catch (err) {
    // Clear unused token & surface genuine SMTP failure instead of a false success message
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpiresAt = undefined;
    await user.save({ validateBeforeSave: false });
    throw new ApiError(502, `Failed to send password reset email: ${err.message}`);
  }

  res.json({
    success: true,
    message: "Password reset link sent to your email address.",
  });
}

async function resetPassword(req, res) {
  const token = req.body?.token || req.params?.token;
  const password = req.body?.password;

  if (!token || !password) {
    throw new ApiError(400, "Reset token and new password are required");
  }
  if (String(password).length < 8) {
    throw new ApiError(400, "New password must be at least 8 characters");
  }

  const user = await User.findOne({
    passwordResetTokenHash: hashResetToken(token),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select("+passwordResetTokenHash");

  if (!user) {
    throw new ApiError(400, "Invalid or expired password reset link");
  }
  if (!user.isActive) {
    throw new ApiError(403, "Account is inactive. Contact administrator.");
  }

  user.password = password;
  user.passwordChangedAt = new Date();
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshToken = undefined;
  await user.save();

  const clientUrl = getPrimaryClientUrl();
  const mail = buildPasswordChangedEmail({
    name:      user.name,
    changedAt: new Date(),
    loginUrl:  `${clientUrl}/login`,
  });

  let confirmationEmailSent = false;
  let confirmationEmailError = null;
  try {
    await sendMail({
      to:      user.email,
      subject: mail.subject,
      text:    mail.text,
      html:    mail.html,
    });
    confirmationEmailSent = true;
  } catch (err) {
    confirmationEmailError = err.message;
  }

  res.json({
    success: true,
    message: confirmationEmailSent
      ? "Password updated successfully. A confirmation email has been sent."
      : "Password updated successfully, though confirmation email delivery failed.",
    data: { confirmationEmailSent, confirmationEmailError },
  });
}

async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body || {};

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, "Current password and new password are required");
  }
  if (String(newPassword).length < 8) {
    throw new ApiError(400, "New password must be at least 8 characters");
  }
  if (currentPassword === newPassword) {
    throw new ApiError(400, "New password must be different from your current password");
  }

  const user = await User.findById(req.user._id).select("+password +refreshToken");
  if (!user) {
    throw new ApiError(404, "User not found");
  }
  if (!user.isActive) {
    throw new ApiError(403, "Account is inactive. Contact administrator.");
  }

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw new ApiError(400, "Current password is incorrect");
  }

  user.password = newPassword;
  user.passwordChangedAt = new Date();
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshToken = refreshToken;
  await user.save();

  const clientUrl = resolveClientUrl(req);
  const mail = buildPasswordChangedEmail({
    name:      user.name,
    changedAt: user.passwordChangedAt,
    loginUrl:  `${clientUrl}/login`,
  });

  let confirmationEmailSent = false;
  let confirmationEmailError = null;
  try {
    await sendMail({
      to:      user.email,
      subject: mail.subject,
      text:    mail.text,
      html:    mail.html,
    });
    confirmationEmailSent = true;
  } catch (err) {
    confirmationEmailError = err.message;
  }

  res.json({
    success: true,
    message: confirmationEmailSent
      ? "Password updated successfully. A confirmation email has been sent."
      : "Password updated successfully.",
    data: {
      accessToken,
      refreshToken,
      passwordChangedAt: user.passwordChangedAt,
      confirmationEmailSent,
      confirmationEmailError,
    },
  });
}

async function refresh(req, res) {
  const { refreshToken } = req.body;
  if (!refreshToken) throw new ApiError(401, "Refresh token required");

  let payload;
  try {
    payload = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch {
    throw new ApiError(401, "Invalid refresh token");
  }

  const user = await User.findById(payload.id).select("+refreshToken");

  if (!user || user.refreshToken !== refreshToken || !user.isActive) {
    throw new ApiError(401, "Invalid refresh token");
  }

  res.json({
    success: true,
    data: { accessToken: signAccessToken(user) }
  });
}

async function logout(req, res) {
  await User.findByIdAndUpdate(req.user._id, {
    $unset: { refreshToken: 1 }
  });

  res.json({ success: true, message: "Logged out" });
}

async function me(req, res) {
  res.json({
    success: true,
    data: req.user.toObject({ transform: (doc, ret) => {
      delete ret.password;
      delete ret.refreshToken;
      return ret;
    }})
  });
}

async function requestReactivation(req, res) {
  const { publicUserId, reason } = req.body;

  if (!publicUserId) {
    throw new ApiError(400, "publicUserId is required");
  }

  const user = await User.findOne({ publicUserId });

  if (!user) throw new ApiError(404, "User ID not found");
  if (user.role !== "client") throw new ApiError(400, "Only client accounts use this reactivation flow");
  if (user.isActive) throw new ApiError(400, "Account is already active");

  const existing = await ReactivationRequest.findOne({
    user: user._id,
    status: "pending"
  });

  if (existing) {
    return res.json({
      success: true,
      message: "Reactivation request is already pending",
      data: existing
    });
  }

  const request = await ReactivationRequest.create({
    user: user._id,
    publicUserId: user.publicUserId,
    reason
  });

  // Notify admins by email (non-blocking)
  setImmediate(() => {
    const clientUrl = getPrimaryClientUrl();
    sendAdminEmailNotifications({
      title:     "Client Reactivation Request",
      summary:   `Client ${user.publicUserId} requested account reactivation.`,
      details:   [`Client ID: ${user.publicUserId}`, `Reason: ${reason || "Not specified"}`],
      severity:  "MEDIUM",
      actionUrl: `${clientUrl}/admin/reactivations`,
      actionLabel: "Review Reactivation Requests",
    }).catch(() => {});
  });

  res.status(201).json({
    success: true,
    message: "Reactivation request sent to admin",
    data: request
  });
}

module.exports = {
  registerClient,
  login,
  forgotPassword,
  resetPassword,
  changePassword,
  refresh,
  logout,
  me,
  requestReactivation
};
