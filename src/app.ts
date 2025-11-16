import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import "dotenv/config";

import { CLIENT_URL } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import authRouter from "./routes/auth";
import ordersRouter from "./routes/orders";
import inventoryRouter from "./routes/inventory";
import transactionsRouter from "./routes/transactions";
import usersRouter from "./routes/users";

const app = express();

app.use(
  cors({
    origin: CLIENT_URL,
    credentials: true,
  }),
);

app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/auth", authRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/inventory", inventoryRouter);
app.use("/api/transactions", transactionsRouter);
app.use("/api/users", usersRouter);

app.use(errorHandler);

export default app;

