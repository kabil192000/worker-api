import { Hono } from "hono";
import bcrypt from "bcryptjs";

interface Env {
  DB: D1Database;
  JWT_SECRET: string; // optional if using JWT
}

export const userRoutes = new Hono<{ Bindings: Env }>();

/* ================= GET USERS ================= */
userRoutes.get("/", async (c) => {
  const users = await c.env.DB
    .prepare("SELECT id, name, email, role, is_active, created_at FROM users ORDER BY id DESC")
    .all();

  return c.json({ success: true, data: users.results });
});

/* ================= CREATE USER ================= */
userRoutes.post("/", async (c) => {
  const body = await c.req.json();
  const { name, email, password, role } = body;

  if (!name || !email || !password) {
    return c.json({ success: false, message: "Name, email, and password are required" }, 400);
  }

  const userRole = role || "user";

  // ✅ Hash password securely
  const hashedPassword = await bcrypt.hash(password, 12); // 12 = cost factor

  const result = await c.env.DB
    .prepare(
      "INSERT INTO users (name, email, password, role, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .bind(name, email, hashedPassword, userRole, 1, new Date().toISOString())
    .run();

  return c.json({ 
    success: true, 
    data: { id: result.meta.last_row_id, name, email, role: userRole, is_active: 1 } 
  });
});

/* ================= UPDATE USER ================= */
userRoutes.put("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json();
  const { name, email, password, role } = body;

  if (!name || !email) {
    return c.json({ success: false, message: "Name and email are required" }, 400);
  }

  const userRole = role || "user";

  try {
    let query = "UPDATE users SET name=?, email=?, role=?";
    const params: any[] = [name, email, userRole];

    if (password) {
      // ✅ Hash password securely for update
      const hashedPassword = await bcrypt.hash(password, 12);
      query += ", password=?";
      params.push(hashedPassword);
    }

    query += " WHERE id=?";
    params.push(id);

    const result = await c.env.DB.prepare(query).bind(...params).run();

    if (!result.success || result.meta.changes === 0) {
      return c.json({ success: false, message: "User not found or no changes" }, 404);
    }

    return c.json({ success: true, message: "User updated successfully" });
  } catch (err: any) {
    console.error("Update failed:", err);
    return c.json({ success: false, message: err.message || "Update failed" }, 500);
  }
});

/* ================= DELETE USER ================= */
userRoutes.delete("/:id", async (c) => {
  const id = Number(c.req.param("id"));

  const result = await c.env.DB.prepare("DELETE FROM users WHERE id=?").bind(id).run();

  if (!result.success || result.meta.changes === 0) {
    return c.json({ success: false, message: "User not found" }, 404);
  }

  return c.json({ success: true, message: "User deleted successfully" });
});
