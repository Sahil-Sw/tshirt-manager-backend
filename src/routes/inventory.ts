import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { authenticate } from "../middleware/auth";

const router = Router();

const rawTshirtSchema = z.object({
  size: z.enum(["XS", "S", "M", "L", "XL", "XXL", "XXXL"]),
  color: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  costPerUnit: z.number().nonnegative(),
  vendor: z.string().min(1),
});

router.get("/raw-tshirts", authenticate, async (_req, res) => {
  const items = await prisma.rawTshirtInventory.findMany({ orderBy: { size: "asc" } });
  res.json(items);
});

router.post("/raw-tshirts", authenticate, async (req, res, next) => {
  try {
    const data = rawTshirtSchema.parse(req.body);
    const item = await prisma.rawTshirtInventory.upsert({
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
  } catch (err) {
    next(err);
  }
});

router.patch("/raw-tshirts/:id", authenticate, async (req, res, next) => {
  try {
    const schema = z.object({ quantity: z.number().int().nonnegative() });
    const data = schema.parse(req.body);

    const item = await prisma.rawTshirtInventory.update({
      where: { id: req.params.id },
      data: { quantity: data.quantity, lastRestocked: new Date() },
    });

    res.json(item);
  } catch (err) {
    next(err);
  }
});

router.get("/raw-tshirts/low-stock", authenticate, async (_req, res) => {
  const items = await prisma.rawTshirtInventory.findMany({ where: { quantity: { lt: 10 } } });
  res.json(items);
});

const dtfPrintSchema = z.object({
  designName: z.string().min(1),
  quantity: z.number().int().nonnegative(),
  costPerUnit: z.number().nonnegative(),
  vendor: z.string().min(1),
  imageUrl: z.string().url().optional(),
});

router.get("/dtf-prints", authenticate, async (_req, res) => {
  const items = await prisma.dTFPrintInventory.findMany({ orderBy: { designName: "asc" } });
  res.json(items);
});

router.post("/dtf-prints", authenticate, async (req, res, next) => {
  try {
    const data = dtfPrintSchema.parse(req.body);
    const item = await prisma.dTFPrintInventory.upsert({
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
  } catch (err) {
    next(err);
  }
});

router.patch("/dtf-prints/:id", authenticate, async (req, res, next) => {
  try {
    const schema = z.object({ quantity: z.number().int().nonnegative() });
    const data = schema.parse(req.body);

    const item = await prisma.dTFPrintInventory.update({
      where: { id: req.params.id },
      data: { quantity: data.quantity, lastRestocked: new Date() },
    });

    res.json(item);
  } catch (err) {
    next(err);
  }
});

router.get("/dtf-prints/low-stock", authenticate, async (_req, res) => {
  const items = await prisma.dTFPrintInventory.findMany({ where: { quantity: { lt: 10 } } });
  res.json(items);
});

export default router;

