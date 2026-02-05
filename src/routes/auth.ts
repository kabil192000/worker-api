import { Hono } from "hono";
import { hashPassword, verifyPassword } from "../utils/hash";

interface Env {
  DB: D1Database;
}
type SignupBody = {
  name: string;
  email: string;
  password: string;
};

export const authRoutes = new Hono<{ Bindings: Env }>();

/* SIGNUP */
authRoutes.post("/signup", async (c) => {
  const body = (await c.req.json()) as SignupBody;
  const { name, email, password } = body;

  if (!name || !email || !password) {
    return c.json({ success: false, message: "All fields required" }, 400);
  }

  const exists = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?")
    .bind(email)
    .first();

  if (exists) {
    return c.json({ success: false, message: "Email exists" }, 409);
  }

  const hashed = await hashPassword(password);

  await c.env.DB.prepare(
    "INSERT INTO users (name,email,password,role,is_active) VALUES (?,?,?,?,1)",
  )
    .bind(name, email, hashed, "user")
    .run();

  return c.json({ success: true, message: "Signup successful" });
});

/* LOGIN */
type LoginBody = {
  email: string;
  password: string;
};

authRoutes.post("/login", async (c) => {
  const body = (await c.req.json()) as LoginBody;
  const { email, password } = body;

  const user = (await c.env.DB.prepare(
    "SELECT * FROM users WHERE email=? AND is_active=1",
  )
    .bind(email)
    .first()) as
    | {
        id: string;
        name: string;
        email: string;
        password: string;
        role: string;
        is_active: number;
      }
    | undefined;

  if (!user || !(await verifyPassword(password, user.password))) {
    return c.json({ success: false, message: "Invalid credentials" }, 401);
  }

  const token = crypto.randomUUID();

  await c.env.DB.prepare(
    "INSERT INTO sessions (user_id, token, is_active) VALUES (?,?,1)",
  )
    .bind(user.id, token)
    .run();

  return c.json({
    success: true,
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
    },
  });
});

/* LOGOUT */
authRoutes.post("/logout", async (c) => {
  const token = c.req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return c.json({ success: false }, 401);
  }

  await c.env.DB.prepare("UPDATE sessions SET is_active=0 WHERE token=?")
    .bind(token)
    .run();

  return c.json({ success: true, message: "Logged out" });
});
