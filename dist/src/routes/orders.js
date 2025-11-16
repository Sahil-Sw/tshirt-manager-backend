"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../prisma");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
const orderItemSchema = zod_1.z.object({
    tshirtSize: zod_1.z.enum(["XS", "S", "M", "L", "XL", "XXL", "XXXL"]),
    tshirtColor: zod_1.z.string().min(1),
    designName: zod_1.z.string().min(1),
    quantity: zod_1.z.number().int().positive(),
    pricePerUnit: zod_1.z.number().positive(),
});
const createOrderSchema = zod_1.z.object({
    customerName: zod_1.z.string().min(1),
    customerPhone: zod_1.z.string().min(1),
    customerEmail: zod_1.z.string().email().optional(),
    notes: zod_1.z.string().optional(),
    items: zod_1.z.array(orderItemSchema).min(1),
});
router.post("/", auth_1.authenticate, async (req, res, next) => {
    try {
        const parsed = createOrderSchema.parse(req.body);
        const user = req.user;
        if (!user) {
            return res.status(401).json({ message: "Not authenticated" });
        }
        const errors = [];
        for (const item of parsed.items) {
            const tshirt = await prisma_1.prisma.rawTshirtInventory.findFirst({
                where: { size: item.tshirtSize, color: item.tshirtColor },
            });
            if (!tshirt || tshirt.quantity < item.quantity) {
                errors.push(`Insufficient raw t-shirt stock for ${item.tshirtSize} / ${item.tshirtColor}`);
            }
            const dtf = await prisma_1.prisma.dTFPrintInventory.findUnique({ where: { designName: item.designName } });
            if (!dtf || dtf.quantity < item.quantity) {
                errors.push(`Insufficient DTF print stock for design ${item.designName}`);
            }
        }
        if (errors.length) {
            return res.status(400).json({ message: "Inventory check failed", errors });
        }
        const now = new Date();
        const year = now.getFullYear();
        const startOfYear = new Date(year, 0, 1);
        const result = await prisma_1.prisma.$transaction(async (tx) => {
            const lastOrder = await tx.order.findFirst({
                where: { createdAt: { gte: startOfYear } },
                orderBy: { createdAt: "desc" },
            });
            let sequence = 1;
            if (lastOrder) {
                const parts = lastOrder.orderNumber.split("-");
                const seqStr = parts[2];
                sequence = Number(seqStr) + 1;
            }
            const orderNumber = `ORD-${year}-${String(sequence).padStart(3, "0")}`;
            for (const item of parsed.items) {
                await tx.rawTshirtInventory.updateMany({
                    where: { size: item.tshirtSize, color: item.tshirtColor },
                    data: { quantity: { decrement: item.quantity } },
                });
                await tx.dTFPrintInventory.update({
                    where: { designName: item.designName },
                    data: { quantity: { decrement: item.quantity } },
                });
            }
            const order = await tx.order.create({
                data: {
                    orderNumber,
                    customerName: parsed.customerName,
                    customerPhone: parsed.customerPhone,
                    customerEmail: parsed.customerEmail,
                    notes: parsed.notes,
                    status: "PENDING",
                    totalCost: parsed.items.reduce((sum, item) => sum + item.quantity * item.pricePerUnit, 0),
                    createdById: user.id,
                    items: {
                        create: parsed.items.map((item) => ({
                            tshirtSize: item.tshirtSize,
                            tshirtColor: item.tshirtColor,
                            designName: item.designName,
                            quantity: item.quantity,
                            pricePerUnit: item.pricePerUnit,
                            totalPrice: item.quantity * item.pricePerUnit,
                        })),
                    },
                    statusHistory: {
                        create: {
                            status: "PENDING",
                            changedById: user.id,
                            notes: "Order created",
                        },
                    },
                },
                include: { items: true },
            });
            return order;
        });
        res.status(201).json(result);
    }
    catch (err) {
        next(err);
    }
});
router.get("/", auth_1.authenticate, async (req, res, next) => {
    try {
        const { status, search, startDate, endDate, summary } = req.query;
        const baseWhere = {};
        if (search && typeof search === "string") {
            baseWhere.OR = [
                { customerName: { contains: search, mode: "insensitive" } },
                { orderNumber: { contains: search, mode: "insensitive" } },
            ];
        }
        if (startDate || endDate) {
            baseWhere.createdAt = {};
            if (startDate && typeof startDate === "string") {
                baseWhere.createdAt.gte = new Date(startDate);
            }
            if (endDate && typeof endDate === "string") {
                baseWhere.createdAt.lte = new Date(endDate);
            }
        }
        if (summary === "true") {
            const [total, pending, inProgress, completed] = await Promise.all([
                prisma_1.prisma.order.count({ where: baseWhere }),
                prisma_1.prisma.order.count({ where: { ...baseWhere, status: "PENDING" } }),
                prisma_1.prisma.order.count({
                    where: {
                        ...baseWhere,
                        status: { in: ["RAW_MATERIAL_CHECK", "DTF_PRINTING", "PRODUCTION"] },
                    },
                }),
                prisma_1.prisma.order.count({
                    where: { ...baseWhere, status: { in: ["COMPLETED", "DELIVERED"] } },
                }),
            ]);
            return res.json({ total, pending, inProgress, completed });
        }
        const where = { ...baseWhere };
        if (status && typeof status === "string") {
            where.status = status;
        }
        const orders = await prisma_1.prisma.order.findMany({
            where,
            orderBy: { createdAt: "desc" },
            include: { items: true },
        });
        res.json(orders);
    }
    catch (err) {
        next(err);
    }
});
router.get("/:id", auth_1.authenticate, async (req, res, next) => {
    try {
        const order = await prisma_1.prisma.order.findUnique({
            where: { id: req.params.id },
            include: {
                items: true,
                createdBy: { select: { id: true, name: true, email: true } },
                statusHistory: {
                    orderBy: { createdAt: "asc" },
                    include: { changedBy: { select: { id: true, name: true } } },
                },
            },
        });
        if (!order) {
            return res.status(404).json({ message: "Order not found" });
        }
        res.json(order);
    }
    catch (err) {
        next(err);
    }
});
router.patch("/:id/status", auth_1.authenticate, async (req, res, next) => {
    try {
        const schema = zod_1.z.object({
            status: zod_1.z.enum(["PENDING", "RAW_MATERIAL_CHECK", "DTF_PRINTING", "PRODUCTION", "COMPLETED", "DELIVERED"]),
            notes: zod_1.z.string().optional(),
        });
        const body = schema.parse(req.body);
        if (!req.user) {
            return res.status(401).json({ message: "Not authenticated" });
        }
        const order = await prisma_1.prisma.order.update({
            where: { id: req.params.id },
            data: {
                status: body.status,
                statusHistory: {
                    create: {
                        status: body.status,
                        changedById: req.user.id,
                        notes: body.notes,
                    },
                },
            },
        });
        res.json(order);
    }
    catch (err) {
        next(err);
    }
});
router.patch("/:id", auth_1.authenticate, async (req, res, next) => {
    try {
        const schema = zod_1.z.object({
            customerName: zod_1.z.string().optional(),
            customerPhone: zod_1.z.string().optional(),
            customerEmail: zod_1.z.string().email().optional().nullable(),
            notes: zod_1.z.string().optional().nullable(),
        });
        const data = schema.parse(req.body);
        const order = await prisma_1.prisma.order.update({
            where: { id: req.params.id },
            data,
        });
        res.json(order);
    }
    catch (err) {
        next(err);
    }
});
router.delete("/:id", auth_1.authenticate, async (req, res, next) => {
    try {
        if (!req.user || req.user.role !== "ADMIN") {
            return res.status(403).json({ message: "Only admins can delete orders" });
        }
        await prisma_1.prisma.order.delete({ where: { id: req.params.id } });
        res.status(204).send();
    }
    catch (err) {
        next(err);
    }
});
exports.default = router;
