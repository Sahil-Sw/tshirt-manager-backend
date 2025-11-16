"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const zod_1 = require("zod");
const prisma_1 = require("../prisma");
const auth_1 = require("../middleware/auth");
const router = (0, express_1.Router)();
const rawTshirtSchema = zod_1.z.object({
    size: zod_1.z.enum(["XS", "S", "M", "L", "XL", "XXL", "XXXL"]),
    color: zod_1.z.string().min(1),
    quantity: zod_1.z.number().int().nonnegative(),
    costPerUnit: zod_1.z.number().nonnegative(),
    vendor: zod_1.z.string().min(1),
});
router.get("/raw-tshirts", auth_1.authenticate, async (_req, res) => {
    const items = await prisma_1.prisma.rawTshirtInventory.findMany({ orderBy: { size: "asc" } });
    res.json(items);
});
router.post("/raw-tshirts", auth_1.authenticate, async (req, res, next) => {
    try {
        const data = rawTshirtSchema.parse(req.body);
        const item = await prisma_1.prisma.rawTshirtInventory.upsert({
            where: {
                size_color_vendor: {
                    size: data.size,
                    color: data.color,
                    vendor: data.vendor,
                },
            },
            update: {
                quantity: { increment: data.quantity },
                costPerUnit: data.costPerUnit,
                lastRestocked: new Date(),
            },
            create: {
                ...data,
                lastRestocked: new Date(),
            },
        });
        res.status(201).json(item);
    }
    catch (err) {
        next(err);
    }
});
router.patch("/raw-tshirts/:id", auth_1.authenticate, async (req, res, next) => {
    try {
        const schema = zod_1.z.object({ quantity: zod_1.z.number().int().nonnegative() });
        const data = schema.parse(req.body);
        const item = await prisma_1.prisma.rawTshirtInventory.update({
            where: { id: req.params.id },
            data: { quantity: data.quantity, lastRestocked: new Date() },
        });
        res.json(item);
    }
    catch (err) {
        next(err);
    }
});
router.get("/raw-tshirts/low-stock", auth_1.authenticate, async (_req, res) => {
    const items = await prisma_1.prisma.rawTshirtInventory.findMany({ where: { quantity: { lt: 10 } } });
    res.json(items);
});
const dtfPrintSchema = zod_1.z.object({
    designName: zod_1.z.string().min(1),
    quantity: zod_1.z.number().int().nonnegative(),
    costPerUnit: zod_1.z.number().nonnegative(),
    vendor: zod_1.z.string().min(1),
    imageUrl: zod_1.z.string().url().optional(),
});
router.get("/dtf-prints", auth_1.authenticate, async (_req, res) => {
    const items = await prisma_1.prisma.dTFPrintInventory.findMany({ orderBy: { designName: "asc" } });
    res.json(items);
});
router.post("/dtf-prints", auth_1.authenticate, async (req, res, next) => {
    try {
        const data = dtfPrintSchema.parse(req.body);
        const item = await prisma_1.prisma.dTFPrintInventory.upsert({
            where: { designName: data.designName },
            update: {
                quantity: { increment: data.quantity },
                costPerUnit: data.costPerUnit,
                vendor: data.vendor,
                imageUrl: data.imageUrl,
                lastRestocked: new Date(),
            },
            create: {
                ...data,
                lastRestocked: new Date(),
            },
        });
        res.status(201).json(item);
    }
    catch (err) {
        next(err);
    }
});
router.patch("/dtf-prints/:id", auth_1.authenticate, async (req, res, next) => {
    try {
        const schema = zod_1.z.object({ quantity: zod_1.z.number().int().nonnegative() });
        const data = schema.parse(req.body);
        const item = await prisma_1.prisma.dTFPrintInventory.update({
            where: { id: req.params.id },
            data: { quantity: data.quantity, lastRestocked: new Date() },
        });
        res.json(item);
    }
    catch (err) {
        next(err);
    }
});
router.get("/dtf-prints/low-stock", auth_1.authenticate, async (_req, res) => {
    const items = await prisma_1.prisma.dTFPrintInventory.findMany({ where: { quantity: { lt: 10 } } });
    res.json(items);
});
exports.default = router;
