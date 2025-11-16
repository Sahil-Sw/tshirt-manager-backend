import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { authenticate, requireRole, type AuthenticatedRequest } from "../middleware/auth";
import { validateBody } from "../middleware/validateRequest";
import { hashPassword } from "../utils/password";

const router = Router();

const updateStatusSchema = z.object({
  status: z.enum(["ACTIVE", "PENDING", "REJECTED"]),
});

const updateMeSchema = z
  .object({
    name: z.string().min(1).optional(),
    email: z.string().email().optional(),
    role: z.enum(["ADMIN", "STAFF"]).optional(),
    password: z.string().min(6).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

// List all users (admin only)
router.get("/", authenticate, requireRole("ADMIN"), async (_req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        status: true,
        createdAt: true,
      },
    });

    res.json(users);
  } catch (err) {
    next(err);
  }
});

// Update a user's status (admin only)
router.patch(
  "/:id/status",
  authenticate,
  requireRole("ADMIN"),
  validateBody(updateStatusSchema),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const { status } = req.body as z.infer<typeof updateStatusSchema>;

      const user = await prisma.user.update({
        where: { id },
        data: { status },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });

      res.json(user);
    } catch (err) {
      next(err);
    }
  },
);

// Update current user's own profile
router.patch(
  "/me",
  authenticate,
  validateBody(updateMeSchema),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({ message: "Not authenticated" });
      }

      const { name, email, role, password } = req.body as z.infer<typeof updateMeSchema>;

      const data: any = {};

      if (name !== undefined) data.name = name;
      if (email !== undefined) data.email = email;
      if (role !== undefined) data.role = role;
      if (password !== undefined) {
        data.password = await hashPassword(password);
      }

      if (Object.keys(data).length === 0) {
        return res.status(400).json({ message: "No changes provided" });
      }

      // Any profile change moves the user back to PENDING status
      data.status = "PENDING";

      const user = await prisma.user.update({
        where: { id: req.user.id },
        data,
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          status: true,
          createdAt: true,
        },
      });

      // Clear refresh token cookie; frontend should also clear stored access token
      res
        .clearCookie("refreshToken")
        .json({
          message:
            "Profile updated. Your account is now pending approval and you have been logged out.",
          user,
        });
    } catch (err) {
      next(err);
    }
  },
);

export default router;

