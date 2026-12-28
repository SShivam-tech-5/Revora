const Message = require("../models/Message");
const Project = require("../models/Project");
const ApiError = require("../utils/apiError");
const { assertProjectAccess } = require("../utils/projectAccess");

function anonymiseSender(sender, viewerRole) {
  if (!sender) return sender;
  if (viewerRole === "admin") return sender;

  const senderRole = sender.role;
  if (viewerRole === "client" && senderRole === "developer") {
    return { _id: sender._id, role: "developer", name: "Developer", publicUserId: "DEV", avatar: null };
  }
  if (viewerRole === "developer" && senderRole === "client") {
    return { _id: sender._id, role: "client", name: "Project Client", publicUserId: "CLIENT", avatar: null };
  }
  return sender;
}

async function listMessages(req, res) {
  const project = await Project.findById(req.params.projectId);
  if (!project) throw new ApiError(404, "Project not found");
  assertProjectAccess(project, req.user);

  const isAdmin = req.user.role === "admin";

  // Recipients NEVER see AI-blocked/held messages; senders can see their own held items
  const filter = { project: project._id };
  if (!isAdmin) {
    filter.$or = [
      { isBlocked: { $ne: true } },
      { sender: req.user._id },
    ];
  }

  const messages = await Message.find(filter)
    .populate("sender", "name role avatar publicUserId")
    .sort({ createdAt: 1 })
    .limit(200);

  const viewerRole = req.user.role;
  const data = messages.map((m) => {
    const obj = m.toObject();
    obj.sender = anonymiseSender(obj.sender, viewerRole);
    return obj;
  });

  res.json({ success: true, data });
}

async function deleteMessage(req, res) {
  const message = await Message.findById(req.params.messageId).populate("sender", "_id");
  if (!message) throw new ApiError(404, "Message not found");

  const isOwner = message.sender?._id.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) throw new ApiError(403, "Not allowed to delete this message");

  message.text       = "";
  message.attachment = undefined;
  message.deletedAt  = new Date();
  await message.save();

  const io = req.app.get("io");
  if (io) {
    io.to(`project:${message.project}`).emit("message:deleted", {
      messageId: message._id,
      projectId: message.project,
    });
  }

  res.json({ success: true, data: { messageId: message._id } });
}

module.exports = { listMessages, deleteMessage };
