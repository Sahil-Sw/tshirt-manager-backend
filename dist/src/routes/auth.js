"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../prisma");
const password_1 = require("../utils/password");
const jwt_1 = require("../utils/jwt");
const auth_1 = require("../middleware/auth");
const validateRequest_1 = require("../middleware/validateRequest");
const router = (0, express_1.Router)();
const registerSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(6),
    name: zod_1.z.string().min(1),
    role: zod_1.z.enum(["ADMIN", "STAFF"]),
});
const loginSchema = zod_1.z.object({
    email: zod_1.z.string().email(),
    password: zod_1.z.string().min(1),
});
router.post("/register", auth_1.authenticate, (0, auth_1.requireRole)("ADMIN"), (0, validateRequest_1.validateBody)(registerSchema), async (req, res, next) => {
    try {
        const { email, password, name, role } = req.body;
        const existing = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (existing) {
            return res.status(400).json({ message: "User with this email already exists" });
        }
        const passwordHash = await (0, password_1.hashPassword)(password);
        const user = await prisma_1.prisma.user.create({
            data: {
                email,
                password: passwordHash,
                name,
                role,
            },
            select: { id: true, email: true, name: true, role: true, createdAt: true },
        });
        res.status(201).json(user);
    }
    catch (err) {
        next(err);
    }
});
router.post("/login", (0, validateRequest_1.validateBody)(loginSchema), async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const user = await prisma_1.prisma.user.findUnique({ where: { email } });
        if (!user) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const valid = await (0, password_1.comparePassword)(password, user.password);
        if (!valid) {
            return res.status(400).json({ message: "Invalid email or password" });
        }
        const payload = { userId: user.id, role: user.role };
        const accessToken = (0, jwt_1.signAccessToken)(payload);
        const refreshToken = (0, jwt_1.signRefreshToken)(payload);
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
            },
        });
    }
    catch (err) {
        next(err);
    }
});
router.get("/me", auth_1.authenticate, async (req, res) => {
    if (!req.user) {
        return res.status(401).json({ message: "Not authenticated" });
    }
    const user = await prisma_1.prisma.user.findUnique({
        where: { id: req.user.id },
        select: { id: true, email: true, name: true, role: true, createdAt: true },
    });
    res.json(user);
});
router.post("/refresh", async (req, res) => {
    const token = req.cookies?.refreshToken;
    if (!token) {
        return res.status(401).json({ message: "Missing refresh token" });
    }
    try {
        const payload = (0, jwt_1.verifyRefreshToken)(token);
        const accessToken = (0, jwt_1.signAccessToken)({ userId: payload.userId, role: payload.role });
        res.json({ accessToken });
    }
    catch {
        return res.status(401).json({ message: "Invalid refresh token" });
    }
});
router.post("/logout", (_req, res) => {
    res.clearCookie("refreshToken").status(204).send();
});
exports.default = router;
