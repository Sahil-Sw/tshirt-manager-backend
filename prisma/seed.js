"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("dotenv/config");
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    const adminEmail = "admin@example.com";
    const existing = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (existing) {
        console.log("Admin user already exists");
        return;
    }
    const passwordHash = await bcryptjs_1.default.hash("admin123", 10);
    await prisma.user.create({
        data: {
            email: adminEmail,
            password: passwordHash,
            name: "Admin",
            role: client_1.Role.ADMIN,
        },
    });
    console.log("Seeded initial admin user:", adminEmail, "password: admin123");
}
main()
    .catch((e) => {
    console.error(e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
