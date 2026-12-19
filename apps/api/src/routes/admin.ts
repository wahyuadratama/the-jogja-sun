import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import mysql from "mysql2/promise";
import { authMiddleware, AuthRequest } from "../middleware/auth";

// Rate limiting store
const loginAttempts = new Map<string, { count: number; resetTime: number }>();

export function createAdminRouter(pool: mysql.Pool): Router {
  const router = Router();

  // ── Upload config dengan magic bytes verification ───────────────
  const uploadsDir = path.join(process.cwd(), "uploads");
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024 },
    fileFilter: (_req, _file, cb) => cb(null, true),
  });

  // ── Helper functions ────────────────────────────────────────────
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

  function validateTextField(
    data: Record<string, unknown>,
    key: "excerpt" | "content" | "cover_url" | "alt_text" | "author",
    maxLength: number,
    label: string,
    cleaned: CleanArticleInput,
    errors: string[]
  ): void {
    if (data[key] === undefined) return;
    if (typeof data[key] !== "string") {
      errors.push(`${label} harus berupa teks`);
      return;
    }
    const value = data[key].trim();
    if (value.length > maxLength) {
      errors.push(`${label} maksimal ${maxLength} karakter`);
      return;
    }
    cleaned[key] = value || null;
  }

  function normalizePublishedAt(value: unknown, errors: string[]): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value !== "string") {
      errors.push("Tanggal terbit tidak valid");
      return null;
    }
    const text = value.trim();
    if (!text) return null;
    const mysqlDate = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;
    const isoDate = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})?)?)?$/;
    if (!mysqlDate.test(text) && !isoDate.test(text)) {
      errors.push("Tanggal terbit tidak valid");
      return null;
    }
    const parsed = mysqlDate.test(text) ? new Date(text.replace(" ", "T") + "+07:00") : new Date(text);
    if (Number.isNaN(parsed.getTime())) {
      errors.push("Tanggal terbit tidak valid");
      return null;
    }
    if (mysqlDate.test(text)) return text;
    return parsed.toISOString().slice(0, 19).replace("T", " ");
  }

  interface CleanArticleInput {
    title?: string;
    category?: string;
    status?: "draft" | "published";
    published_at?: string | null;
    excerpt?: string | null;
    content?: string | null;
    cover_url?: string | null;
    alt_text?: string | null;
    author?: string | null;
  }

  function validateArticleData(data: unknown, isUpdate = false): { valid: boolean; errors: string[]; cleaned: CleanArticleInput } {
    const errors: string[] = [];
    const cleaned: CleanArticleInput = {};
    if (typeof data !== "object" || data === null || Array.isArray(data)) {
      return { valid: false, errors: ["Body artikel harus berupa objek JSON"], cleaned };
    }
    const body = data as Record<string, unknown>;

    if (!isUpdate || body.title !== undefined) {
      if (typeof body.title !== "string" || !body.title.trim()) {
        errors.push("Judul wajib diisi");
      } else if (body.title.trim().length > 500) {
        errors.push("Judul maksimal 500 karakter");
      } else {
        cleaned.title = body.title.trim();
      }
    }

    if (!isUpdate || body.category !== undefined) {
      if (typeof body.category !== "string" || !body.category.trim()) {
        errors.push("Kategori wajib diisi");
      } else if (body.category.trim().length > 50) {
        errors.push("Kategori maksimal 50 karakter");
      } else {
        cleaned.category = body.category.trim();
      }
    }

    if (!isUpdate || body.status !== undefined) {
      if (body.status === "draft" || body.status === "published") {
        cleaned.status = body.status;
      } else if (body.status !== undefined) {
        errors.push("Status hanya boleh 'draft' atau 'published'");
      }
    }

    const publishedAt = normalizePublishedAt(body.published_at, errors);
    if (publishedAt !== undefined) cleaned.published_at = publishedAt;

    validateTextField(body, "excerpt", 2000, "Ringkasan", cleaned, errors);
    validateTextField(body, "content", 100000, "Isi artikel", cleaned, errors);
    validateTextField(body, "cover_url", 500, "URL cover", cleaned, errors);
    validateTextField(body, "alt_text", 500, "Alt text", cleaned, errors);
    validateTextField(body, "author", 200, "Penulis", cleaned, errors);

    return { valid: errors.length === 0, errors, cleaned };
  }

  function getWIBDateTime(): string {
    const now = new Date();
    // Convert UTC to WIB (UTC+7)
    const wibTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    return wibTime.toISOString().slice(0, 19).replace("T", " ");
  }

  // ── POST /api/admin/login dengan rate limiting ──────────────────
  router.post("/login", async (req: Request, res: Response) => {
    const { email, password } = req.body;
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      res.status(400).json({ error: "Email dan password wajib diisi" });
      return;
    }

    // Rate limiting check
    const key = `${req.ip}-${email.trim().toLowerCase()}`;
    const now = Date.now();
    const attempt = loginAttempts.get(key);

    if (attempt && attempt.resetTime > now) {
      if (attempt.count >= 5) {
        res.status(429).json({ error: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit" });
        return;
      }
    } else {
      // Reset if expired
      loginAttempts.delete(key);
    }

    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) throw new Error("Konfigurasi JWT tidak tersedia");

      // Always query database to check email existence
      const [rows] = await pool.query(
        "SELECT id, name, email, password_hash FROM admins WHERE email = ?",
        [email.trim()]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];

      // Dummy hash for timing attack protection
      const dummyHash = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.1wN2eYt8rWgWfXj0nT2pI2nH5q0m6k.";
      const hashToCompare = rows.length > 0 ? rows[0].password_hash : dummyHash;

      // Always run bcrypt.compare for consistent timing
      const match = await bcrypt.compare(password, hashToCompare);

      if (rows.length === 0 || !match) {
        // Update rate limiting
        const currentAttempt = loginAttempts.get(key) || { count: 0, resetTime: now + 15 * 60 * 1000 };
        currentAttempt.count++;
        loginAttempts.set(key, currentAttempt);

        res.status(401).json({ error: "Email atau password salah" });
        return;
      }

      // Successful login - clear attempts
      loginAttempts.delete(key);

      const admin = rows[0];
      const token = jwt.sign({ id: admin.id, email: admin.email }, secret, { expiresIn: "24h" });
      res.json({ token, name: admin.name, email: admin.email });
    } catch (err: unknown) {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  // ── Semua route di bawah ini wajib auth ───────────────────────
  router.use(authMiddleware);

  // ── POST /api/admin/upload dengan magic bytes verification ─────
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

      const imageType = detectImageType(req.file.buffer);
      if (!imageType) {
        res.status(400).json({ error: "Format file tidak valid" });
        return;
      }
      const filename = `${crypto.randomBytes(16).toString("hex")}.${imageType}`;
      const targetPath = path.join(uploadsDir, filename);
      try {
        fs.writeFileSync(targetPath, req.file.buffer);
        res.json({ url: `/uploads/${filename}` });
      } catch {
        if (fs.existsSync(targetPath)) fs.unlinkSync(targetPath);
        res.status(500).json({ error: "Gagal menyimpan file" });
      }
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
    if (!isValidArticleId(req.params.id)) {
      res.status(400).json({ error: "ID artikel tidak valid" });
      return;
    }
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
    // Validate input
    const validation = validateArticleData(req.body, false);
    if (!validation.valid) {
      res.status(400).json({ error: validation.errors.join(", ") });
      return;
    }

    const { cleaned } = validation;
    const categoryValue = cleaned.category;
    if (typeof categoryValue !== "string" || categoryValue.trim() === "") {
      res.status(400).json({ error: "Kategori wajib diisi" });
      return;
    }
    const categoryName = categoryValue.trim();
    const titleValue = cleaned.title;
    if (typeof titleValue !== "string" || titleValue.trim() === "") {
      res.status(400).json({ error: "Judul wajib diisi" });
      return;
    }

    try {
      // Check category exists
      const [catRows] = await pool.query(
        "SELECT name FROM categories WHERE LOWER(name) = LOWER(?)",
        [categoryName]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (catRows.length === 0) {
        res.status(400).json({ error: `Kategori "${categoryName}" tidak ditemukan` });
        return;
      }

      // Use canonical category name from DB
      const canonicalCategory = catRows[0].name;

      // Determine status
      const status = cleaned.status || "draft";

      // Generate slug
      const slug = await uniqueSlug(pool, toSlug(titleValue));

      // Set published_at only when first published
      let published_at = null;
      if (status === "published" && !cleaned.published_at) {
        published_at = getWIBDateTime();
      } else if (cleaned.published_at) {
        published_at = cleaned.published_at;
      }

      const [result] = await pool.query(
        "INSERT INTO articles (slug, title, excerpt, content, category, cover_url, alt_text, author, published_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          slug,
          titleValue,
          cleaned.excerpt || null,
          cleaned.content || null,
          canonicalCategory,
          cleaned.cover_url || null,
          cleaned.alt_text || null,
          cleaned.author || null,
          published_at,
          status
        ]
      ) as [mysql.ResultSetHeader, mysql.FieldPacket[]];

      res.status(201).json({ id: result.insertId, slug });
    } catch (err: unknown) {
      if (isDuplicateSlugError(err)) {
        res.status(409).json({ error: "Slug artikel sudah digunakan" });
        return;
      }
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  // ── PUT /api/admin/articles/:id ───────────────────────────────
  router.put("/articles/:id", async (req: Request, res: Response) => {
    if (!isValidArticleId(req.params.id)) {
      res.status(400).json({ error: "ID artikel tidak valid" });
      return;
    }
    try {
      // Get existing article
      const [existingRows] = await pool.query(
        "SELECT * FROM articles WHERE id = ?",
        [req.params.id]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];

      if (existingRows.length === 0) {
        res.status(404).json({ error: "Artikel tidak ditemukan" });
        return;
      }

      const existing = existingRows[0];

      // Validate input
      const validation = validateArticleData(req.body, true);
      if (!validation.valid) {
        res.status(400).json({ error: validation.errors.join(", ") });
        return;
      }
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, "published_at") &&
          (req.body.published_at === null || req.body.published_at === "")) {
        res.status(400).json({ error: "Tanggal terbit tidak valid" });
        return;
      }

      const { cleaned } = validation;

      // Check category if being updated
      if (Object.prototype.hasOwnProperty.call(cleaned, "category")) {
        const categoryValue = cleaned.category;
        if (typeof categoryValue !== "string" || categoryValue.trim() === "") {
          res.status(400).json({ error: "Kategori wajib diisi" });
          return;
        }
        const [catRows] = await pool.query(
          "SELECT name FROM categories WHERE LOWER(name) = LOWER(?)",
          [categoryValue.trim()]
        ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
        if (catRows.length === 0) {
          res.status(400).json({ error: `Kategori "${categoryValue.trim()}" tidak ditemukan` });
          return;
        }
        cleaned.category = catRows[0].name; // Use canonical name
      }

      // Build update query
      const allowed = ["title", "excerpt", "content", "category", "cover_url", "alt_text", "author", "published_at", "status"];
      const fields: string[] = [];
      const values: unknown[] = [];

      for (const [key, value] of Object.entries(cleaned)) {
        if (allowed.includes(key)) {
          fields.push(`${key} = ?`);
          values.push(value);
        }
      }

      if (fields.length === 0) {
        res.status(400).json({ error: "Tidak ada field yang diubah" });
        return;
      }

      // Handle published_at logic
      if (cleaned.status === "published" && existing.status !== "published" && !cleaned.published_at) {
        // First time publishing - set WIB time
        fields.push("published_at = ?");
        values.push(getWIBDateTime());
      } else if (cleaned.status === "published" && existing.status === "published" && cleaned.published_at === undefined) {
        // Already published, keep existing published_at
        // Don't update published_at
      }
      // If published_at is explicitly provided, use it (already in fields)

      values.push(req.params.id);
      await pool.query(`UPDATE articles SET ${fields.join(", ")} WHERE id = ?`, values);
      res.json({ ok: true });
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  // ── DELETE /api/admin/articles/:id ────────────────────────────
  router.delete("/articles/:id", async (req: Request, res: Response) => {
    if (!isValidArticleId(req.params.id)) {
      res.status(400).json({ error: "ID artikel tidak valid" });
      return;
    }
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

function isValidArticleId(value: string): boolean {
  return /^[1-9]\d*$/.test(value);
}

function isDuplicateSlugError(error: unknown): boolean {
  return typeof error === "object" && error !== null &&
    ((error as { code?: string }).code === "ER_DUP_ENTRY");
}

function detectImageType(buffer: Buffer): "jpg" | "png" | "webp" | null {
  if (buffer.length >= 3 &&
      buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }
  if (buffer.length >= 8 &&
      buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e &&
      buffer[3] === 0x47 && buffer[4] === 0x0d && buffer[5] === 0x0a &&
      buffer[6] === 0x1a && buffer[7] === 0x0a) {
    return "png";
  }
  if (buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP") {
    return "webp";
  }
  return null;
}
