import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "the_jogja_sun",
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "the-jogja-sun-api" });
});

// GET /api/categories
app.get("/api/categories", async (_req, res) => {
  try {
    const [rows] = await pool.query("SELECT id, slug, name FROM categories ORDER BY name ASC");
    res.json(rows);
  } catch {
    res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
  }
});

// GET /api/articles?category=<slug>
app.get("/api/articles", async (req, res) => {
  try {
    const { category } = req.query;
    if (category) {
      const [rows] = await pool.query(
        "SELECT id, slug, title, excerpt, category, cover_url, alt_text, author, published_at FROM articles WHERE status = ? AND LOWER(category) = LOWER(?) ORDER BY published_at DESC LIMIT 20",
        ["published", category]
      );
      res.json(rows);
    } else {
      const [rows] = await pool.query(
        "SELECT id, slug, title, excerpt, category, cover_url, alt_text, author, published_at FROM articles WHERE status = ? ORDER BY published_at DESC LIMIT 20",
        ["published"]
      );
      res.json(rows);
    }
  } catch {
    res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
  }
});

// GET /api/articles/:slug
app.get("/api/articles/:slug", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, slug, title, excerpt, content, category, cover_url, alt_text, author, published_at FROM articles WHERE slug = ? AND status = ?",
      [req.params.slug, "published"]
    ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    if (rows.length === 0) {
      res.status(404).json({ error: "Artikel tidak ditemukan" });
      return;
    }
    res.json(rows[0]);
  } catch {
    res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
  }
});

const PORT = process.env.PORT ?? 4000;
app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
