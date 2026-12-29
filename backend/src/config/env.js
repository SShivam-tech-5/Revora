const REQUIRED_ENV_VARS = [
  "MONGO_URI",
  "JWT_ACCESS_SECRET",
  "JWT_REFRESH_SECRET",
];

function validateEnv() {
  const missing = REQUIRED_ENV_VARS.filter((key) => !String(process.env[key] || "").trim());
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. Check your .env or hosting environment settings.`
    );
  }

  if (process.env.NODE_ENV === "production") {
    if (!process.env.CLIENT_URL && !process.env.CLIENT_URLS) {
      console.warn("[Startup Warning] CLIENT_URL is not set; CORS and email links will fall back to localhost.");
    }
    if (!process.env.GEMINI_API_KEY) {
      console.warn("[Startup Warning] GEMINI_API_KEY is not set; AI security analysis will hold flagged content.");
    }
    if (!process.env.BREVO_API_KEY && (!process.env.MAIL_USER || !process.env.MAIL_PASSWORD)) {
      console.warn("[Startup Warning] Neither BREVO_API_KEY nor MAIL_USER/MAIL_PASSWORD is set; email notifications and invites will fail.");
    }
    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      console.warn("[Startup Warning] Cloudinary credentials incomplete; file uploads will fail.");
    }
  }
}

module.exports = { validateEnv };
