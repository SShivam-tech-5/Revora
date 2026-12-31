const DirectMessage = require("../models/DirectMessage");
const User          = require("../models/User");
const ApiError      = require("../utils/apiError");

function sanitiseUser(user) {
  if (!user) return user;
  return {
    _id:          user._id,
    name:         user.name,
    role:         user.role,
    publicUserId: user.publicUserId,
  };
}

/** GET /dm/threads — admin & developer: list DM threads with last message + unread count */
async function listThreads(req, res) {
  const me = req.user._id;
  const isAdmin = req.user.role === "admin";

  const match = {
    $or: [{ recipient: me }, { sender: me }],
  };

  // Non-admins NEVER see AI-blocked messages from the other party (can see own held messages)
  if (!isAdmin) {
    match.$and = [
      {
        $or: [
          { isBlocked: { $ne: true } },
          { sender: me },
        ],
      },
    ];
  }

  const threads = await DirectMessage.aggregate([
    { $match: match },
    { $sort: { createdAt: -1 } },
    {
      $group: {
        _id: {
          $cond: [{ $eq: ["$sender", me] }, "$recipient", "$sender"],
        },
        lastMessage: { $first: "$$ROOT" },
        unread: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ["$recipient", me] },
                  { $eq: ["$read", false] },
                  ...(isAdmin ? [] : [{ $ne: ["$isBlocked", true] }]),
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    { $sort: { "lastMessage.createdAt": -1 } },
  ]);

  const partnerFields = isAdmin ? "name email role publicUserId" : "name role publicUserId";
  const populated = await Promise.all(
    threads.map(async (t) => {
      const partner = await User.findById(t._id).select(partnerFields);
      return { partner, lastMessage: t.lastMessage, unread: t.unread };
    })
  );

  const visible = populated.filter((t) => {
    if (!t.partner) return false;
    if (!isAdmin && t.partner.role !== "admin") return false;
    return true;
  });

  res.json({ success: true, data: visible });
}

/** GET /dm/:withUserId — get thread history between me and another user */
async function getThread(req, res) {
  const me = req.user._id;
  const other = req.params.withUserId;

  const otherUser = await User.findById(other).select("name role publicUserId");
  if (!otherUser) throw new ApiError(404, "User not found");

  if (req.user.role !== "admin" && otherUser.role !== "admin") {
    throw new ApiError(403, "You can only direct-message admins");
  }

  const filter = {
    $or: [
      { sender: me,    recipient: other },
      { sender: other, recipient: me },
    ],
  };

  // Non-admins NEVER see AI-blocked messages from the other party (can see own held messages)
  if (req.user.role !== "admin") {
    filter.$and = [
      {
        $or: [
          { isBlocked: { $ne: true } },
          { sender: me },
        ],
      },
    ];
  }

  const messages = await DirectMessage.find(filter)
    .sort({ createdAt: 1 })
    .populate("sender",    "name role publicUserId")
    .populate("recipient", "name role publicUserId");

  await DirectMessage.updateMany(
    { sender: other, recipient: me, read: false, isBlocked: { $ne: true } },
    { $set: { read: true } }
  );

  res.json({ success: true, data: { messages, partner: sanitiseUser(otherUser) } });
}

/** GET /dm/admins — client only: get list of admins to chat with */
async function listAdmins(req, res) {
  const admins = await User.find({ role: "admin", isActive: true }).select("name publicUserId role");
  res.json({ success: true, data: admins });
}

/** GET /dm/users — admin only: list all active users admin can DM */
async function listAllUsers(req, res) {
  const users = await User.find({
    role:     { $in: ["client", "developer"] },
    isActive: true,
  })
    .select("name publicUserId role")
    .sort({ role: 1, name: 1 });
  res.json({ success: true, data: users });
}

/** DELETE /dm/:messageId — soft-delete a DM (own message or admin) */
async function deleteDM(req, res) {
  const dm = await DirectMessage.findById(req.params.messageId).populate("sender", "_id");
  if (!dm) throw new ApiError(404, "Message not found");

  const isOwner = dm.sender?._id.toString() === req.user._id.toString();
  const isAdmin = req.user.role === "admin";
  if (!isOwner && !isAdmin) throw new ApiError(403, "Not allowed to delete this message");

  dm.text = "";
  dm.deletedAt = new Date();
  await dm.save();

  const io = req.app.get("io");
  if (io) {
    const otherUserId = isOwner ? dm.recipient.toString() : dm.sender?._id.toString();
    io.to(`user:${req.user._id}`).to(`user:${otherUserId}`).emit("dm:deleted", {
      messageId: dm._id,
    });
  }

  res.json({ success: true, data: { messageId: dm._id } });
}

module.exports = { listThreads, getThread, listAdmins, listAllUsers, deleteDM };
