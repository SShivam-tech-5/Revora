require("dotenv").config();

const connectDB = require("../src/config/db");
const User = require("../src/models/User");
const { generatePublicId } = require("../src/utils/publicId");

async function seed() {
  await connectDB();

  const email = process.env.SUPER_ADMIN_EMAIL;
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const name = process.env.SUPER_ADMIN_NAME || "Super Admin";

  if (!email || !password) {
    throw new Error("SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD are required");
  }

  const existing = await User.findOne({ email: email.toLowerCase() });

  if (existing) {
    console.log(`User already exists: ${existing.publicUserId} (${existing.role})`);
    process.exit(0);
  }

  const admin = await User.create({
    publicUserId: generatePublicId("ADM"),
    name,
    email: email.toLowerCase(),
    password,
    role: "admin",
    isActive: true
  });

  console.log(`Super admin created: ${admin.publicUserId}`);
  process.exit(0);
}

seed().catch(error => {
  console.error(error);
  process.exit(1);
});
