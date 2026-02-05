import { Hono } from "hono";

export const portfolioRoutes = new Hono<{ Bindings: Env }>();

/* ================= CREATE ================= */
/* ================= CREATE ================= */
portfolioRoutes.post("/", async (c) => {
  try {
    const form = await c.req.formData();

    const title = form.get("title");
    const category = form.get("category");
    const image = form.get("image");

    if (
      typeof title !== "string" ||
      typeof category !== "string" ||
      !(image instanceof File)
    ) {
      return c.json({ success: false, message: "All fields required" }, 400);
    }

    const uid =
      Date.now().toString() + "-" + Math.random().toString(36).slice(2);
    const key = `portfolio/${uid}-${image.name}`;

    // ✅ Upload to R2
    const uploadResult = await c.env.PORTFOLIO_BUCKET.put(key, image.stream(), {
      httpMetadata: { contentType: image.type },
    });

    // 🔹 Temporary debug
    console.log("✅ Uploaded key:", key, "Result:", uploadResult);

    // save key in DB
    const result = await c.env.DB.prepare(
      "INSERT INTO portfolios (title, category, image) VALUES (?, ?, ?)"
    )
      .bind(title, category, key)
      .run();

    return c.json({
      success: true,
      data: {
        id: result.meta.last_row_id,
        title,
        category,
        image: `/assets/${key}`,
        created_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("CREATE PORTFOLIO ERROR:", err);
    return c.json({ success: false, message: "Server error" }, 500);
  }
});

/* ================= READ ================= */
portfolioRoutes.get("/", async (c) => {
  const { results } = await c.env.DB
    .prepare("SELECT * FROM portfolios ORDER BY id DESC")
    .all();

const baseUrl = c.req.url.split("/portfolios")[0];

const data = results.map((p: any) => ({
  ...p,
  image: `${baseUrl}/assets/${p.image}`,
}));

  return c.json({ success: true, data });
});

/* ================= UPDATE ================= */
portfolioRoutes.put("/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const form = await c.req.formData();

  const title = form.get("title");
  const category = form.get("category");
  const image = form.get("image");

  if (typeof title !== "string" || typeof category !== "string") {
    return c.json({ success: false, message: "Invalid data" }, 400);
  }

  let imageKey: string | null = null;

  // new image upload
  if (image instanceof File) {
    imageKey = `portfolio/${crypto.randomUUID()}-${image.name}`;
    await c.env.PORTFOLIO_BUCKET.put(imageKey, image.stream(), {
      httpMetadata: { contentType: image.type },
    });
  }

  if (imageKey) {
    await c.env.DB.prepare(
      "UPDATE portfolios SET title=?, category=?, image=? WHERE id=?"
    )
      .bind(title, category, imageKey, id)
      .run();
  } else {
    await c.env.DB.prepare(
      "UPDATE portfolios SET title=?, category=? WHERE id=?"
    )
      .bind(title, category, id)
      .run();
  }

  return c.json({ success: true });
});

/* ================= DELETE ================= */
portfolioRoutes.delete("/:id", async (c) => {
  const id = Number(c.req.param("id"));

  // get image key from DB
  const row: any = await c.env.DB
    .prepare("SELECT image FROM portfolios WHERE id=?")
    .bind(id)
    .first();

  if (!row) {
    return c.json({ success: false, message: "Not found" }, 404);
  }

  // delete from R2
  await c.env.PORTFOLIO_BUCKET.delete(row.image);

  // delete from DB
  await c.env.DB
    .prepare("DELETE FROM portfolios WHERE id=?")
    .bind(id)
    .run();

  return c.json({ success: true });
});
