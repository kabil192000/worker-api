import { Hono } from "hono";

interface Env {
  DB: D1Database;
}

export const enquiryRoutes = new Hono<{ Bindings: Env }>();


enquiryRoutes.post("/", async (c) => {
  const data = await c.req.json();

  await c.env.DB
    .prepare(
      "INSERT INTO enquiries (name,email,phone,service_type,message) VALUES (?,?,?,?,?)"
    )
    .bind(
      data.name,
      data.email,
      data.phone,
      data.service_type,
      data.message
    )
    .run();

  return c.json({ success: true, message: "Enquiry sent" });
});

enquiryRoutes.get("/", async (c) => {
  const rows = await c.env.DB
    .prepare("SELECT * FROM enquiries ORDER BY id DESC")
    .all();

  return c.json({ success: true, data: rows.results });
});
