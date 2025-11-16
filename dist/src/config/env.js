"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.JWT_REFRESH_SECRET = exports.JWT_SECRET = exports.CLIENT_URL = exports.PORT = exports.env = void 0;
const zod_1 = require("zod");
const envSchema = zod_1.z.object({
    DATABASE_URL: zod_1.z.string().min(1),
    JWT_SECRET: zod_1.z.string().min(1),
    JWT_REFRESH_SECRET: zod_1.z.string().min(1),
    CLIENT_URL: zod_1.z.string().url(),
    PORT: zod_1.z.string().optional(),
    NODE_ENV: zod_1.z.string().optional(),
});
exports.env = envSchema.parse(process.env);
exports.PORT = Number(exports.env.PORT ?? 5000);
exports.CLIENT_URL = exports.env.CLIENT_URL;
exports.JWT_SECRET = exports.env.JWT_SECRET;
exports.JWT_REFRESH_SECRET = exports.env.JWT_REFRESH_SECRET;
