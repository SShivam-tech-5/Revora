const cloudinary = require("../config/cloudinary");
const ApiError   = require("../utils/apiError");
const { analyseUploadAsync } = require("../../ai-agent/agents/orchestrator");

async function uploadFile(req, res) {
  if (!req.file) throw new ApiError(400, "File is required");

  if (!process.env.CLOUDINARY_CLOUD_NAME) {
    throw new ApiError(503, "Cloudinary is not configured");
  }

  const base64 = req.file.buffer.toString("base64");
  const dataUri = `data:${req.file.mimetype};base64,${base64}`;
  const isVideoOrAudio =
    req.file.mimetype.startsWith("video") || req.file.mimetype.startsWith("audio");
  const resourceType = isVideoOrAudio ? "video" : "auto";

  const result = await cloudinary.uploader.upload(dataUri, {
    resource_type: resourceType,
    folder: `devflow/${req.user.publicUserId}`
  });

  const payload = {
    url:          result.secure_url,
    publicId:     result.public_id,
    resourceType: result.resource_type,
    originalName: req.file.originalname,
    mimeType:     req.file.mimetype,
  };

  // If caller asks for synchronous pre-scan (e.g., standalone deliverable/feedback upload)
  const io = req.app.get("io");
  const projectId = req.body?.projectId || req.query?.projectId || null;

  if (req.body?.scanSync === "true" || req.query?.scanSync === "true") {
    const scanResult = await analyseUploadAsync({
      fileUrl:            result.secure_url,
      publicId:           result.public_id,
      resourceType:       result.resource_type,
      mimeType:           req.file.mimetype,
      originalName:       req.file.originalname,
      userId:             req.user._id.toString(),
      uploaderRole:       req.user.role,
      projectId,
      projectName:        req.body?.projectName || null,
      projectDescription: req.body?.projectDescription || null,
      io
    });

    return res.status(201).json({
      success: true,
      data: {
        ...payload,
        aiStatus:       scanResult.status,
        deliveryAction: scanResult.delivery_action,
        riskLevel:      scanResult.risk_level,
        reason:         scanResult.reason,
      }
    });
  }

  // Otherwise return immediately (chat attachments are gated before delivery in evaluateAndGateMessage)
  res.status(201).json({
    success: true,
    data: payload
  });
}

module.exports = { uploadFile };
