import { Hono } from "hono";
import { cors } from "hono/cors";

import { seedAdmin } from "./seed/admin";

import { authRoutes } from "./routes/auth";
import { enquiryRoutes } from "./routes/enquiries";
import { userRoutes } from "./routes/user";
import { portfolioRoutes } from "./routes/portfolios";

export interface Env {
  DB: D1Database;

  // admin seed vars
  ADMIN_NAME: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;

  // R2
  PORTFOLIO_BUCKET: R2Bucket;
}

const app = new Hono<{ Bindings: Env }>();

/* =========================
   CORS
========================= */
app.use(
  "*",
  cors({
    origin: "http://localhost:3000",
    credentials: true,
  }),
);

/* =========================
   SEED DEFAULT ADMIN (ONCE)
========================= */
let seeded = false;

app.use("*", async (c, next) => {
  if (!seeded) {
    await seedAdmin(c.env);
    seeded = true;
  }
  await next();
});

/* =========================
   ROUTES
========================= */
app.route("/api/auth", authRoutes);
app.route("/api/enquiries", enquiryRoutes);
app.route("/api/users", userRoutes);
app.route("/api/portfolios", portfolioRoutes);

/* =========================
   R2 ASSETS (PORTFOLIO IMAGES)
========================= */
app.get("/assets/*", async (c) => {
  const key = c.req.path.replace("/assets/", "");

  const object = await c.env.PORTFOLIO_BUCKET.get(key);
  if (!object) return c.notFound();

  return new Response(object.body, {
    headers: {
      "Content-Type": object.httpMetadata?.contentType || "image/jpeg",
    },
  });
});

export default app;
