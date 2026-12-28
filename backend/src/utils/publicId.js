const crypto = require("crypto");

function generatePublicId(prefix) {
  return `${prefix}-${crypto.randomBytes(5).toString("hex").toUpperCase().slice(0, 7)}`;
}

module.exports = { generatePublicId };
