import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { db } from "@workspace/db";
import {
  usersTable,
  passwordResetSessionsTable,
} from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";

const router = Router();

const SECRET  = process.env.JWT_SECRET     || "dev_fallback_secret_change_me_in_production";
const EXPIRES = process.env.JWT_EXPIRES_IN || "7d";

const OTP_TTL_MINUTES         = 10;
const RESET_TOKEN_TTL_MINUTES = 15;
const OTP_RESEND_COOLDOWN_MS  = 60 * 1000;
const MAX_OTP_ATTEMPTS        = 5;

const signToken = (payload: object) => jwt.sign(payload, SECRET, { expiresIn: EXPIRES as any });

const hashValue = (value: string) =>
  crypto.createHash("sha256").update(String(value)).digest("hex");

const generateOtp = () =>
  String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");

const generateResetToken = () => crypto.randomBytes(32).toString("hex");

const formatUser = (user: any) => ({
  id:        user.id,
  name:      user.name,
  email:     user.email,
  phone:     user.phone,
  role:      user.role.toLowerCase(),
  isActive:  user.isActive,
  createdAt: user.createdAt || null,
});

const ok = (res: any, message: string, data?: any, status = 200) =>
  res.status(status).json({ success: true, message, data });

const fail = (res: any, message: string, status = 400) =>
  res.status(status).json({ success: false, message });

// POST /api/auth/login
router.post("/login", async (req, res, next) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password || !role) return fail(res, "email, password, and role are required", 400);

    const dbRole = role === "admin" ? "ADMIN" : role === "staff" ? "STAFF" : null;
    if (!dbRole) return fail(res, "role must be 'admin' or 'staff'", 400);

    const [user] = await db.select().from(usersTable)
      .where(and(
        eq(usersTable.email, email.toLowerCase().trim()),
        eq(usersTable.role, dbRole),
        eq(usersTable.isActive, true),
      )).limit(1);

    if (!user) return fail(res, "Invalid email or password", 401);

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) return fail(res, "Invalid email or password", 401);

    const token = signToken({ id: user.id, role });
    return ok(res, "Login successful", { token, user: formatUser(user) });
  } catch (err) { next(err); }
});

// GET /api/auth/me
router.get("/me", async (req: any, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) return fail(res, "Access denied", 401);
    const token = authHeader.split(" ")[1];
    if (!token) return fail(res, "Access denied", 401);

    let decoded: any;
    try { decoded = jwt.verify(token, SECRET); } catch { return fail(res, "Invalid or expired token", 401); }

    const [user] = await db.select({
      id: usersTable.id, name: usersTable.name, email: usersTable.email,
      phone: usersTable.phone, role: usersTable.role,
      isActive: usersTable.isActive, createdAt: usersTable.createdAt,
    }).from(usersTable).where(eq(usersTable.id, decoded.id)).limit(1);

    if (!user) return fail(res, "User account no longer exists. Please log in again.", 401);
    if (!user.isActive) return fail(res, "Your account has been deactivated. Contact the admin.", 403);
    return ok(res, "User profile fetched", formatUser(user));
  } catch (err) { next(err); }
});

// PUT /api/auth/me — update the logged-in user's display name
router.put("/me", async (req: any, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) return fail(res, "Access denied", 401);
    const token = authHeader.split(" ")[1];
    let decoded: any;
    try { decoded = jwt.verify(token, SECRET); } catch { return fail(res, "Invalid or expired token", 401); }

    const newName = (req.body.name || "").trim();
    if (!newName) return fail(res, "Name cannot be empty.", 400);
    if (newName.length > 100) return fail(res, "Name must be 100 characters or fewer.", 400);

    const [updated] = await db
      .update(usersTable)
      .set({ name: newName })
      .where(eq(usersTable.id, decoded.id))
      .returning({ id: usersTable.id, name: usersTable.name, email: usersTable.email, role: usersTable.role });

    if (!updated) return fail(res, "User not found.", 404);
    return ok(res, "Profile updated", formatUser(updated as any));
  } catch (err) { next(err); }
});

// POST /api/auth/change-password
router.post("/change-password", async (req: any, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    if (!authHeader || !authHeader.startsWith("Bearer ")) return fail(res, "Access denied", 401);
    const token = authHeader.split(" ")[1];
    let decoded: any;
    try { decoded = jwt.verify(token, SECRET); } catch { return fail(res, "Invalid or expired token", 401); }

    const { currentPassword, newPassword } = req.body;
    const currentTrimmed = (currentPassword || "").trim();
    const newTrimmed     = (newPassword || "").trim();

    if (!currentTrimmed || !newTrimmed) return fail(res, "currentPassword and newPassword are required", 400);
    if (newTrimmed.length < 6) return fail(res, "New password must be at least 6 characters", 400);
    if (currentTrimmed === newTrimmed) return fail(res, "New password must be different from the current password", 400);

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, decoded.id)).limit(1);
    if (!user) return fail(res, "User not found", 404);

    const match = await bcrypt.compare(currentPassword, user.password);
    if (!match) return fail(res, "Current password is incorrect", 401);

    const hashed = await bcrypt.hash(newPassword, 10);
    await db.update(usersTable).set({ password: hashed }).where(eq(usersTable.id, decoded.id));
    return ok(res, "Password changed successfully");
  } catch (err) { next(err); }
});

// POST /api/auth/request-password-reset
router.post("/request-password-reset", async (req, res, next) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const genericMsg = "If that email is registered, a verification code has been sent.";

    const [user] = await db.select({
      id: usersTable.id, name: usersTable.name, email: usersTable.email,
    }).from(usersTable)
      .where(and(eq(usersTable.email, email), eq(usersTable.isActive, true)))
      .limit(1);

    if (!user) return ok(res, genericMsg, { expiresInMinutes: OTP_TTL_MINUTES });

    const [session] = await db.select({ lastSentAt: passwordResetSessionsTable.lastSentAt })
      .from(passwordResetSessionsTable)
      .where(eq(passwordResetSessionsTable.userId, user.id))
      .limit(1);

    if (session && Date.now() - new Date(session.lastSentAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
      return ok(res, genericMsg, { expiresInMinutes: OTP_TTL_MINUTES });
    }

    const otp          = generateOtp();
    const otpHash      = hashValue(otp);
    const otpExpiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);

    if (session) {
      await db.update(passwordResetSessionsTable).set({
        otpHash, otpExpiresAt, attemptCount: 0, lastSentAt: new Date(),
        verifiedAt: null, resetTokenHash: null, resetTokenExpiresAt: null, consumedAt: null,
      }).where(eq(passwordResetSessionsTable.userId, user.id));
    } else {
      await db.insert(passwordResetSessionsTable).values({
        userId: user.id, otpHash, otpExpiresAt, lastSentAt: new Date(),
      });
    }

    return ok(res, genericMsg, { delivery: "console", previewCode: otp, expiresInMinutes: OTP_TTL_MINUTES });
  } catch (err) { next(err); }
});

// POST /api/auth/verify-password-reset-otp
router.post("/verify-password-reset-otp", async (req, res, next) => {
  try {
    const email = (req.body.email || "").trim().toLowerCase();
    const otp   = (req.body.otp || "").trim();

    const [user] = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, email), eq(usersTable.isActive, true)))
      .limit(1);

    if (!user) return fail(res, "Invalid or expired verification code", 401);

    const [session] = await db.select().from(passwordResetSessionsTable)
      .where(eq(passwordResetSessionsTable.userId, user.id)).limit(1);

    if (!session) return fail(res, "Invalid or expired verification code", 401);
    if (session.consumedAt || session.verifiedAt) return fail(res, "This verification code has already been used", 400);
    if (session.attemptCount >= MAX_OTP_ATTEMPTS) return fail(res, "Too many incorrect attempts. Request a new code.", 429);
    if (session.otpExpiresAt && new Date(session.otpExpiresAt).getTime() < Date.now()) {
      return fail(res, "Verification code has expired. Request a new one.", 401);
    }
    if (!session.otpHash || hashValue(otp) !== session.otpHash) {
      await db.update(passwordResetSessionsTable)
        .set({ attemptCount: (session.attemptCount || 0) + 1 })
        .where(eq(passwordResetSessionsTable.userId, user.id));
      return fail(res, "Invalid or expired verification code", 401);
    }

    const resetToken          = generateResetToken();
    const resetTokenHash      = hashValue(resetToken);
    const resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000);

    await db.update(passwordResetSessionsTable).set({
      verifiedAt: new Date(), resetTokenHash, resetTokenExpiresAt,
    }).where(eq(passwordResetSessionsTable.userId, user.id));

    return ok(res, "Verification successful.", { resetToken, expiresInMinutes: RESET_TOKEN_TTL_MINUTES });
  } catch (err) { next(err); }
});

// POST /api/auth/reset-password
router.post("/reset-password", async (req, res, next) => {
  try {
    const emailTrimmed = (req.body.email || "").trim().toLowerCase();
    const newTrimmed   = (req.body.newPassword || "").trim();
    const resetTrimmed = (req.body.resetToken || "").trim();

    if (!emailTrimmed || !newTrimmed || !resetTrimmed) return fail(res, "email, newPassword, and resetToken are required", 400);
    if (newTrimmed.length < 6) return fail(res, "New password must be at least 6 characters", 400);

    const [user] = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(and(eq(usersTable.email, emailTrimmed), eq(usersTable.isActive, true)))
      .limit(1);

    if (!user) return fail(res, "Password reset session is invalid or expired", 401);

    const [session] = await db.select().from(passwordResetSessionsTable)
      .where(eq(passwordResetSessionsTable.userId, user.id)).limit(1);

    if (!session || !session.verifiedAt || session.consumedAt) return fail(res, "Password reset session is invalid or expired", 401);
    if (!session.resetTokenHash || !session.resetTokenExpiresAt) return fail(res, "Password reset session is invalid or expired", 401);
    if (new Date(session.resetTokenExpiresAt).getTime() < Date.now()) return fail(res, "Password reset session has expired. Request a new code.", 401);
    if (hashValue(resetTrimmed) !== session.resetTokenHash) return fail(res, "Password reset session is invalid or expired", 401);

    const hashed = await bcrypt.hash(newTrimmed, 10);
    await db.update(usersTable).set({ password: hashed }).where(eq(usersTable.id, user.id));
    await db.update(passwordResetSessionsTable).set({ consumedAt: new Date() }).where(eq(passwordResetSessionsTable.userId, user.id));

    return ok(res, "Password reset successfully.");
  } catch (err) { next(err); }
});

export default router;
