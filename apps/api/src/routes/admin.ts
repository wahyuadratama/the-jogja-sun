import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import mysql from "mysql2/promise";
import { authMiddleware, AuthRequest } from "../middleware/auth";

export function createAdminRouter(pool: mysql.Pool): Router {
  const router = Router();

  // ── Upload config ──────────────────────────────────────────────
  const uploadsDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const clean = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
      cb(null, `${Date.now()}-${clean}`);
    },
  });

  const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowed = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
      if (allowed.includes(file.mimetype)) cb(null, true);
      else cb(new Error("Hanya file gambar (jpg, png, webp) yang diizinkan"));
    },
  });

  // ── Helper slug ────────────────────────────────────────────────
  function toSlug(text: string): string {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");
  }

  async function uniqueSlug(pool: mysql.Pool, base: string): Promise<string> {
    let slug = base;
    let counter = 2;
    while (true) {
      const [rows] = await pool.query("SELECT id FROM articles WHERE slug = ?", [slug]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (rows.length === 0) return slug;
      slug = `${base}-${counter++}`;
    }
  }

  // ── POST /api/admin/login ──────────────────────────────────────
  router.post("/login", async (req: Request, res: Response) => {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: "Email dan password wajib diisi" });
      return;
    }
    try {
      const [rows] = await pool.query(
        "SELECT id, name, email, password_hash FROM admins WHERE email = ?",
        [email]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (rows.length === 0) {
        res.status(401).json({ error: "Email atau password salah" });
        return;
      }
      const admin = rows[0];
      const match = await bcrypt.compare(password, admin.password_hash);
      if (!match) {
        res.status(401).json({ error: "Email atau password salah" });
        return;
      }
      const secret = process.env.JWT_SECRET;
      if (!secret) throw new Error("JWT_SECRET tidak dikonfigurasi");
      const token = jwt.sign({ id: admin.id, email: admin.email }, secret, { expiresIn: "24h" });
      res.json({ token, name: admin.name, email: admin.email });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      if (msg === "JWT_SECRET tidak dikonfigurasi") {
        res.status(500).json({ error: msg });
      } else {
        res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
      }
    }
  });

  // ── Semua route di bawah ini wajib auth ───────────────────────
  router.use(authMiddleware);

  // ── POST /api/admin/upload ─────────────────────────────────────
  router.post("/upload", (req: Request, res: Response) => {
    upload.single("cover")(req, res, (err) => {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
        res.status(400).json({ error: "Ukuran file maksimal 2MB" });
        return;
      }
      if (err) {
        res.status(400).json({ error: err.message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: "File cover wajib dikirim" });
        return;
      }
      res.json({ url: `/uploads/${req.file.filename}` });
    });
  });

  // ── GET /api/admin/articles ────────────────────────────────────
  router.get("/articles", async (req: Request, res: Response) => {
    try {
      const { status } = req.query;
      let sql = "SELECT id, slug, title, excerpt, category, cover_url, alt_text, author, published_at, status, updated_at FROM articles";
      const params: string[] = [];
      if (status === "draft" || status === "published") {
        sql += " WHERE status = ?";
        params.push(status);
      }
      sql += " ORDER BY updated_at DESC";
      const [rows] = await pool.query(sql, params);
      res.json(rows);
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  // ── GET /api/admin/articles/:id ───────────────────────────────
  router.get("/articles/:id", async (req: Request, res: Response) => {
    try {
      const [rows] = await pool.query(
        "SELECT * FROM articles WHERE id = ?",
        [req.params.id]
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

  // ── POST /api/admin/articles ───────────────────────────────────
  router.post("/articles", async (req: Request, res: Response) => {
    const { title, excerpt, content, category, cover_url, alt_text, author, status, published_at } = req.body;
    if (!title || !title.trim()) {
      res.status(400).json({ error: "Title wajib diisi" });
      return;
    }
    if (!category || !category.trim()) {
      res.status(400).json({ error: "Category wajib diisi" });
      return;
    }
    try {
      const [catRows] = await pool.query(
        "SELECT name FROM categories WHERE LOWER(name) = LOWER(?)",
        [category]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (catRows.length === 0) {
        res.status(400).json({ error: `Kategori "${category}" tidak ditemukan` });
        return;
      }
      const validStatus = status === "published" ? "published" : "draft";
      const slug = await uniqueSlug(pool, toSlug(title));
      const pubAt = validStatus === "published" ? (published_at || new Date().toISOString().slice(0, 19).replace("T", " ")) : null;
      const [result] = await pool.query(
        "INSERT INTO articles (slug, title, excerpt, content, category, cover_url, alt_text, author, published_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [slug, title, excerpt ?? null, content ?? null, category, cover_url ?? null, alt_text ?? null, author ?? null, pubAt, validStatus]
      ) as [mysql.ResultSetHeader, mysql.FieldPacket[]];
      res.status(201).json({ id: result.insertId, slug });
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  // ── PUT /api/admin/articles/:id ───────────────────────────────
  router.put("/articles/:id", async (req: Request, res: Response) => {
    try {
      const [existing] = await pool.query(
        "SELECT id FROM articles WHERE id = ?",
        [req.params.id]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (existing.length === 0) {
        res.status(404).json({ error: "Artikel tidak ditemukan" });
        return;
      }
      const allowed = ["title", "excerpt", "content", "category", "cover_url", "alt_text", "author", "published_at", "status"];
      const fields: string[] = [];
      const values: unknown[] = [];
      for (const key of allowed) {
        if (key in req.body) {
          fields.push(`${key} = ?`);
          values.push(req.body[key]);
        }
      }
      if (fields.length === 0) {
        res.status(400).json({ error: "Tidak ada field yang diubah" });
        return;
      }
      // Auto-set published_at saat status berubah ke published
      if (req.body.status === "published" && !req.body.published_at) {
        fields.push("published_at = ?");
        values.push(new Date().toISOString().slice(0, 19).replace("T", " "));
      }
      values.push(req.params.id);
      await pool.query(`UPDATE articles SET ${fields.join(", ")} WHERE id = ?`, values);
      res.json({ ok: true });
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  // ── DELETE /api/admin/articles/:id ────────────────────────────
  router.delete("/articles/:id", async (req: Request, res: Response) => {
    try {
      const [existing] = await pool.query(
        "SELECT id FROM articles WHERE id = ?",
        [req.params.id]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (existing.length === 0) {
        res.status(404).json({ error: "Artikel tidak ditemukan" });
        return;
      }
      await pool.query("DELETE FROM articles WHERE id = ?", [req.params.id]);
      res.json({ ok: true });
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  return router;
}
