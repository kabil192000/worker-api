export async function authMiddleware(c: any, next: any) {
  const token = c.req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    return c.json({ success: false, message: "Unauthorized" }, 401);
  }

  const session = await c.env.DB.prepare(
    `SELECT users.* FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token=? AND sessions.is_active=1`,
  )
    .bind(token)
    .first();

  if (!session) {
    return c.json({ success: false, message: "Invalid token" }, 401);
  }

  c.set("user", session);
  await next();
}
