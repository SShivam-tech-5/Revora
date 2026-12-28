require("dotenv").config();

const http = require("http");
const mongoose = require("mongoose");
const { Server } = require("socket.io");

const app = require("./app");
const connectDB = require("./config/db");
const { validateEnv } = require("./config/env");
const { corsOriginCallback } = require("./config/urls");
const initSocket = require("./socket");
const { startCleanupJob, stopCleanupJob } = require("./services/cleanupService");
const {
  startReviewScheduler,
  stopReviewScheduler,
} = require("../ai-agent/services/reviewSchedulerService");

const PORT = Number(process.env.PORT || 8089);

async function start() {
  try {
    validateEnv();
    await connectDB();

    const server = http.createServer(app);

    const io = new Server(server, {
      cors: {
        origin: corsOriginCallback,
        credentials: true,
      },
    });

    app.set("io", io);
    initSocket(io);
    startCleanupJob();
    startReviewScheduler(io);

    server.listen(PORT, "0.0.0.0", () => {
      console.log(
        `Revora server running on port ${PORT} (${process.env.NODE_ENV || "development"})`
      );
    });

    let shuttingDown = false;
    const shutdown = async (signal) => {
      if (shuttingDown) return;
      shuttingDown = true;
      console.log(`[Server] Received ${signal}, shutting down gracefully...`);

      stopCleanupJob();
      stopReviewScheduler();

      io.close(() => {
        server.close(async () => {
          try {
            await mongoose.connection.close(false);
          } catch (err) {
            console.error("[Server] Error closing MongoDB connection:", err.message);
          }
          process.exit(0);
        });
      });

      setTimeout(() => {
        console.error("[Server] Forced exit after shutdown timeout");
        process.exit(1);
      }, 10000).unref();
    };

    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

start();
