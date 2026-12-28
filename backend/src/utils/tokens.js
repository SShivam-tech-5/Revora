const jwt = require("jsonwebtoken");

function signAccessToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role, publicUserId: user.publicUserId },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES || "15m" }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    { id: user._id.toString(), type: "refresh" },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRES || "7d" }
  );
}

module.exports = { signAccessToken, signRefreshToken };
