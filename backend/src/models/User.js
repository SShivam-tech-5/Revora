const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema({
  publicUserId: {
    type: String,
    required: true,
    unique: true,
    immutable: true,
    index: true
  },
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    index: true
  },
  password: {
    type: String,
    required: true,
    minlength: 8,
    select: false
  },
  role: {
    type: String,
    enum: ["admin", "developer", "client"],
    required: true,
    index: true
  },
  avatar: String,
  isActive: {
    type: Boolean,
    default: true,
    index: true
  },
  deactivatedAt: Date,
  lastLoginAt: Date,
  lastProjectActivityAt: Date,
  passwordChangedAt: Date,
  refreshToken: {
    type: String,
    select: false
  },
  passwordResetTokenHash: {
    type: String,
    select: false
  },
  passwordResetExpiresAt: Date
}, { timestamps: true });

userSchema.pre("save", async function(next) {
  if (!this.isModified("password")) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function(password) {
  return bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("User", userSchema);
