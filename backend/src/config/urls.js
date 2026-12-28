function normalizeOrigin(value) {
  if (!value) return "";
  return String(value).trim().replace(/\/+$/, "");
}

function parseConfiguredOrigins() {
  const raw = [process.env.CLIENT_URL, process.env.CLIENT_URLS]
    .filter(Boolean)
    .join(",");

  return raw
    .split(",")
    .map(normalizeOrigin)
    .filter(Boolean);
}

const DEV_LOCAL_ORIGINS = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:5176",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  "http://127.0.0.1:5176",
];

function getAllowedOrigins() {
  const configured = parseConfiguredOrigins();
  if (process.env.NODE_ENV === "production") {
    return [...new Set(configured)];
  }
  return [...new Set([...configured, ...DEV_LOCAL_ORIGINS])];
}

function matchesWildcardOrigin(pattern, origin) {
  if (!pattern.includes("*")) return pattern === origin;
  const escaped = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, "[a-zA-Z0-9-]+");
  return new RegExp(`^${escaped}$`, "i").test(origin);
}

function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = normalizeOrigin(origin);

  const allowed = getAllowedOrigins();
  if (allowed.some((entry) => matchesWildcardOrigin(entry, normalized))) {
    return true;
  }

  if (
    process.env.NODE_ENV !== "production" &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
  ) {
    return true;
  }

  return false;
}

function corsOriginCallback(origin, callback) {
  if (isOriginAllowed(origin)) {
    return callback(null, true);
  }
  return callback(new Error("Not allowed by CORS"));
}

function getPrimaryClientUrl() {
  const configured = parseConfiguredOrigins().filter((u) => !u.includes("*"));
  return configured[0] || "http://localhost:5173";
}

function resolveClientUrl(req) {
  const origin = normalizeOrigin(req?.headers?.origin);
  if (origin && isOriginAllowed(origin)) {
    return origin;
  }
  return getPrimaryClientUrl();
}

module.exports = {
  normalizeOrigin,
  getAllowedOrigins,
  isOriginAllowed,
  corsOriginCallback,
  getPrimaryClientUrl,
  resolveClientUrl,
};
