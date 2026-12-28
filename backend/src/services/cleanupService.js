const User = require("../models/User");

async function deactivateInactiveClients() {
  const days = Number(process.env.CLIENT_INACTIVITY_DAYS || 30);
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const result = await User.updateMany(
    {
      role: "client",
      isActive: true,
      $or: [
        { lastProjectActivityAt: { $lt: cutoff } },
        { lastProjectActivityAt: null, createdAt: { $lt: cutoff } }
      ]
    },
    {
      $set: {
        isActive: false,
        deactivatedAt: new Date()
      },
      $unset: { refreshToken: 1 }
    }
  );

  return result.modifiedCount || 0;
}

let cleanupTimer = null;

function startCleanupJob() {
  if (cleanupTimer) return;
  const run = async () => {
    try {
      const count = await deactivateInactiveClients();
      if (count) console.log(`Auto-deactivated ${count} inactive client(s)`);
    } catch (error) {
      console.error("Cleanup job failed:", error.message);
    }
  };

  run();
  cleanupTimer = setInterval(run, 24 * 60 * 60 * 1000);
  if (typeof cleanupTimer.unref === "function") cleanupTimer.unref();
}

function stopCleanupJob() {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}

module.exports = { startCleanupJob, stopCleanupJob, deactivateInactiveClients };
