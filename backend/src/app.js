import cors from "cors";
import express from "express";
import { AppError, notFound } from "./lib/errors.js";
import { createAdminRouter } from "./routes/admin.js";
import { createAuthRouter } from "./routes/auth.js";
import { createCommunityRouter } from "./routes/community.js";
import { createFavoritesRouter } from "./routes/favorites.js";
import { createFreeRouter } from "./routes/free.js";
import { createPaymentsRouter } from "./routes/payments.js";
import { createListingsRouter } from "./routes/listings.js";
import { createOrdersRouter } from "./routes/orders.js";
import { createReportsRouter } from "./routes/reports.js";
import { createRequirementsRouter } from "./routes/requirements.js";
import { createTransportationRouter } from "./routes/transportation.js";

export function createApp({ config, supabase, supabaseAuth = supabase, frontendDir }) {
  const app = express();
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Cache-Control": "no-store"
    });
    next();
  });
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.corsOrigins.includes(origin)) return callback(null, true);
      return callback(new AppError(403, "CORS_ORIGIN_DENIED", "This origin is not allowed to call the API"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type"],
    maxAge: 600
  }));
  app.use(express.json({ limit: "1mb", type: "application/json" }));

  app.get("/health", (_req, res) => res.json({ status: "ok" }));
  app.use("/api/auth", createAuthRouter(supabase, supabaseAuth));
  app.use("/api/listings", createListingsRouter(supabase));
  app.use("/api/orders", createOrdersRouter(supabase));
  app.use("/api/requirements", createRequirementsRouter(supabase));
  app.use("/api/reports", createReportsRouter(supabase));
  app.use("/api/favorites", createFavoritesRouter(supabase));
  app.use("/api/payments", createPaymentsRouter(supabase));
  app.use("/api/community", createCommunityRouter(supabase));
  app.use("/api/transportation", createTransportationRouter(supabase));
  app.use("/api/free", createFreeRouter(supabase));
  app.use("/api/admin", createAdminRouter(supabase));

  if (frontendDir) {
    app.use(express.static(frontendDir, {
      index: "final.html",
      redirect: false,
      fallthrough: true
    }));
  }

  app.use((req, _res, next) => next(notFound(`No route matches ${req.method} ${req.path}`)));
  app.use((error, _req, res, _next) => {
    const known = error instanceof AppError;
    const status = known ? error.status : 500;
    if (!known) console.error(error);
    res.status(status).json({
      error: {
        code: known ? error.code : "INTERNAL_ERROR",
        message: known ? error.message : "An unexpected server error occurred",
        ...(known && error.details ? { details: error.details } : {})
      }
    });
  });
  return app;
}
