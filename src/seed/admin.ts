import { hashPassword } from "../utils/hash";

interface Env {
  DB: D1Database;
  ADMIN_NAME: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
}

export async function seedAdmin(env: Env) {
  const exists = await env.DB.prepare("SELECT id FROM users WHERE email = ?")
    .bind(env.ADMIN_EMAIL)
    .first();

  if (exists) {
    console.log("✅ Admin already exists");
    return;
  }

  const hashed = await hashPassword(env.ADMIN_PASSWORD);

  await env.DB.prepare(
    `INSERT INTO users (name,email,password,role,is_active)
       VALUES (?,?,?,?,1)`,
  )
    .bind(env.ADMIN_NAME, env.ADMIN_EMAIL, hashed, "admin")
    .run();

  console.log("🔥 Default admin user created");
}
