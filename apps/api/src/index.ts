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

// Placeholder — endpoint artikel akan diimplementasi Fase 2
app.get("/api/articles", async (_req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, slug, title, excerpt, category, cover_url, author, published_at FROM articles WHERE status = ? ORDER BY published_at DESC LIMIT 20",
      ["published"]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Database not available" });
  }
});

const PORT = process.env.PORT ?? 4000;
app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
