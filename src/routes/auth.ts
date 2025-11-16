import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { hashPassword, comparePassword } from "../utils/password";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../utils/jwt";
import { authenticate, requireRole, type AuthenticatedRequest } from "../middleware/auth";
import { validateBody } from "../middleware/validateRequest";

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  role: z.enum(["ADMIN", "STAFF"]),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

// Public self-registration: creates a PENDING user that must be approved by an admin
router.post("/register-public", validateBody(registerSchema), async (req, res, next) => {
  try {
    const { email, password, name, role } = req.body as z.infer<typeof registerSchema>;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: "User with this email already exists" });
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        password: passwordHash,
        name,
        role,
        status: "PENDING",
      },
      select: { id: true, email: true, name: true, role: true, status: true, createdAt: true },
    });

    res.status(201).json({
      message: "Registration successful. Your account is pending approval by an administrator.",
      user,
    });
  } catch (err) {
    next(err);
  }
});

// Admin-only registration for immediately active users
router.post("/register", authenticate, requireRole("ADMIN"), validateBody(registerSchema), async (req, res, next) => {
  try {
    const { email, password, name, role } = req.body as z.infer<typeof registerSchema>;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(400).json({ message: "User with this email already exists" });
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        email,
        password: passwordHash,
        name,
        role,
        // Admin-created users are active immediately
        status: "ACTIVE",
      },
      select: { id: true, email: true, name: true, role: true, status: true, createdAt: true },
    });

    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
});

router.post("/login", validateBody(loginSchema), async (req, res, next) => {
  try {
    const { email, password } = req.body as z.infer<typeof loginSchema>;

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    if (user.status !== "ACTIVE") {
      if (user.status === "PENDING") {
        return res
          .status(403)
          .json({ message: "Your account is pending approval by an administrator." });
      }

      if (user.status === "REJECTED") {
        return res
          .status(403)
          .json({ message: "Your account has been rejected. Please contact an administrator." });
      }
    }

    const valid = await comparePassword(password, user.password);
    if (!valid) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const payload = { userId: user.id, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    res
      .cookie("refreshToken", refreshToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      })
      .json({
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          status: user.status,
        },
      });
  } catch (err) {
    next(err);
  }
});

router.get("/me", authenticate, async (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    return res.status(401).json({ message: "Not authenticated" });
  }

  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    select: { id: true, email: true, name: true, role: true, status: true, createdAt: true },
  });

  res.json(user);
});

router.post("/refresh", async (req, res) => {
  const token = req.cookies?.refreshToken as string | undefined;
  if (!token) {
    return res.status(401).json({ message: "Missing refresh token" });
  }

  try {
    const payload = verifyRefreshToken(token);
    const accessToken = signAccessToken({ userId: payload.userId, role: payload.role });
    res.json({ accessToken });
  } catch {
    return res.status(401).json({ message: "Invalid refresh token" });
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie("refreshToken").status(204).send();
});

export default router;

