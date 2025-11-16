import { Router } from "express";
import { z } from "zod";
import { prisma } from "../prisma";
import { authenticate, type AuthenticatedRequest } from "../middleware/auth";

const router = Router();

const transactionSchema = z.object({
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.enum([
    "ORDER_PAYMENT",
    "RAW_MATERIAL_PURCHASE",
    "DTF_PRINT_PURCHASE",
    "OTHER_EXPENSE",
    "OTHER_INCOME",
  ]),
  amount: z.number().positive(),
  description: z.string().min(1),
  relatedOrderId: z.string().uuid().optional(),
  date: z.string().datetime().optional(),
});

router.post("/", authenticate, async (req: AuthenticatedRequest, res, next) => {
  try {
    if (!req.user) {
      return res.status(401).json({ message: "Not authenticated" });
    }

    const parsed = transactionSchema.parse(req.body);

    const transaction = await prisma.transaction.create({
      data: {
        type: parsed.type,
        category: parsed.category,
        amount: parsed.amount,
        description: parsed.description,
        relatedOrderId: parsed.relatedOrderId,
        date: parsed.date ? new Date(parsed.date) : new Date(),
        createdById: req.user.id,
      },
    });

    res.status(201).json(transaction);
  } catch (err) {
    next(err);
  }
});

router.get("/", authenticate, async (req, res, next) => {
  try {
    const { type, category, startDate, endDate } = req.query;

    const where: any = {};
    if (type && typeof type === "string") {
      where.type = type;
    }
    if (category && typeof category === "string") {
      where.category = category;
    }
    if (startDate || endDate) {
      where.date = {};
      if (startDate && typeof startDate === "string") {
        where.date.gte = new Date(startDate);
      }
      if (endDate && typeof endDate === "string") {
        where.date.lte = new Date(endDate);
      }
    }

    const transactions = await prisma.transaction.findMany({
      where,
      orderBy: { date: "desc" },
      include: { relatedOrder: { select: { id: true, orderNumber: true } } },
    });

    res.json(transactions);
  } catch (err) {
    next(err);
  }
});

router.get("/balance", authenticate, async (_req, res, next) => {
  try {
    const [incomeAgg, expenseAgg] = await Promise.all([
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { type: "INCOME" },
      }),
      prisma.transaction.aggregate({
        _sum: { amount: true },
        where: { type: "EXPENSE" },
      }),
    ]);

    const income = incomeAgg._sum.amount ?? 0;
    const expenses = expenseAgg._sum.amount ?? 0;

    res.json({ income, expenses, balance: income - expenses });
  } catch (err) {
    next(err);
  }
});

router.get("/summary", authenticate, async (_req, res, next) => {
  try {
    const transactions = await prisma.transaction.findMany({ orderBy: { date: "asc" } });

    const summary: Record<
      string,
      { month: string; income: number; expenses: number; net: number }
    > = {};

    for (const tx of transactions) {
      const d = tx.date;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!summary[key]) {
        summary[key] = { month: key, income: 0, expenses: 0, net: 0 };
      }
      if (tx.type === "INCOME") {
        summary[key].income += Number(tx.amount);
      } else {
        summary[key].expenses += Number(tx.amount);
      }
      summary[key].net = summary[key].income - summary[key].expenses;
    }

    res.json(Object.values(summary));
  } catch (err) {
    next(err);
  }
});

export default router;

