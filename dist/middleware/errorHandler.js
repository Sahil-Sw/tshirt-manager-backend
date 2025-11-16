"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = errorHandler;
const zod_1 = require("zod");
// Centralized error handler
function errorHandler(err, _req, res, _next) {
    if (err instanceof zod_1.ZodError) {
        return res.status(400).json({
            message: "Validation error",
            issues: err.issues,
        });
    }
    console.error("Unhandled error:", err);
    return res.status(500).json({
        message: "Internal server error",
    });
}
