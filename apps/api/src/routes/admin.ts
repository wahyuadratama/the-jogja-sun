import { Router, Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import mysql from "mysql2/promise";
import { AuthRequest, createAuthMiddleware, requireAdmin } from "../middleware/auth";
import { getVideoStoragePaths, isUuid, safeFinalPath } from "../lib/video-storage";
import { streamMp4 } from "../lib/video-stream";

const loginAttempts = new Map<string, { count: number; resetTime: number }>();

export function createAdminRouter(pool: mysql.Pool): Router {
  const router = Router();
  const auth = createAuthMiddleware(pool);
  const uploadsDir = path.join(process.cwd(), "uploads");
  const videoStorage = getVideoStoragePaths();
  if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });

  function pagination(req: Request) {
    const pageRaw = req.query.page;
    const limitRaw = req.query.limit;
    const page = pageRaw === undefined ? 1 : Number(pageRaw);
    const limit = limitRaw === undefined ? 20 : Number(limitRaw);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) return null;
    return { page, limit, offset: (page - 1) * limit };
  }

  function isValidSlug(value: unknown): value is string {
    return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
  }

  function toSlug(text: string): string {
    return text.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
  }

  function getWIBDateTime(): string {
    const now = new Date();
    return new Date(now.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 19).replace("T", " ");
  }

  function detectImageType(buffer: Buffer): "jpg" | "png" | "webp" | null {
    if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "jpg";
    if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))) return "png";
    if (buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "webp";
    return null;
  }

  function parseYouTubeUrl(value: unknown): string | null {
    if (typeof value !== "string") return null;
    let url: URL;
    try { url = new URL(value.trim()); } catch { return null; }
    const host = url.hostname.toLowerCase();
    let id = "";
    if (host === "youtu.be") id = url.pathname.slice(1).split("/")[0];
    else if (["youtube.com", "www.youtube.com", "m.youtube.com"].includes(host)) {
      if (url.pathname === "/watch") id = url.searchParams.get("v") ?? "";
      else {
        const parts = url.pathname.split("/").filter(Boolean);
        if (["embed", "shorts"].includes(parts[0]) && parts[1]) id = parts[1];
      }
    } else return null;
    return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
  }

  function userResponse(row: mysql.RowDataPacket) {
    return {
      id: row.id,
      name: row.display_name || row.name || row.email.split("@")[0],
      display_name: row.display_name,
      email: row.email,
      role: row.role,
      is_active: row.is_active === 1,
      last_login_at: row.last_login_at,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  router.post("/login", async (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      res.status(400).json({ error: "Email dan password wajib diisi" });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const key = `${req.ip}-${normalizedEmail}`;
    const now = Date.now();
    const attempt = loginAttempts.get(key);
    if (attempt && attempt.resetTime > now && attempt.count >= 5) {
      res.status(429).json({ error: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit" });
      return;
    }
    if (attempt && attempt.resetTime <= now) loginAttempts.delete(key);

    try {
      const [rows] = await pool.query(
        "SELECT id, name, display_name, email, password_hash, role, is_active FROM admins WHERE LOWER(email) = ?",
        [normalizedEmail]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      const dummyHash = "$2b$12$C6UzMDM.H6dfI/f/IKcEe.1wN2eYt8rWgWfXj0nT2pI2nH5q0m6k.";
      const match = await bcrypt.compare(password, rows.length ? rows[0].password_hash : dummyHash);
      if (rows.length === 0 || rows[0].is_active !== 1 || !match) {
        const current = loginAttempts.get(key) ?? { count: 0, resetTime: now + 15 * 60 * 1000 };
        current.count++;
        loginAttempts.set(key, current);
        res.status(401).json({ error: "Email atau password salah" });
        return;
      }
      loginAttempts.delete(key);
      const admin = rows[0];
      await pool.query("UPDATE admins SET last_login_at = NOW() WHERE id = ?", [admin.id]);
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        res.status(503).json({ error: "Konfigurasi login tidak tersedia" });
        return;
      }
      const token = jwt.sign({ sub: admin.id, role: admin.role, email: admin.email, name: admin.display_name || admin.name }, secret, { expiresIn: "24h" });
      res.json({ token, name: admin.display_name || admin.name, email: admin.email, role: admin.role });
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  router.use(auth);

  router.get("/articles/:id/video", async (req: AuthRequest, res: Response) => {
    const id=Number(req.params.id);
    if(!Number.isInteger(id)||id<1){res.status(400).json({error:"ID artikel tidak valid"});return;}
    try {
      const [rows]=await pool.query(
        "SELECT video_source_type,video_file_path FROM articles WHERE id=? AND content_type='video'",
        [id]
      ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(!rows.length||rows[0].video_source_type!=="upload"||!rows[0].video_file_path){
        res.status(404).json({error:"Video upload tidak ditemukan"});return;
      }
      const filePath=safeFinalPath(videoStorage.root,rows[0].video_file_path);
      if(!filePath){res.status(404).json({error:"Video tidak ditemukan"});return;}
      await streamMp4(filePath,req,res,false);
    }catch{
      res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
    }
  });
  router.head("/articles/:id/video", async (req: AuthRequest, res: Response) => {
    const id=Number(req.params.id);
    if(!Number.isInteger(id)||id<1){res.status(400).json({error:"ID artikel tidak valid"});return;}
    try {
      const [rows]=await pool.query(
        "SELECT video_source_type,video_file_path FROM articles WHERE id=? AND content_type='video'",
        [id]
      ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(!rows.length||rows[0].video_source_type!=="upload"||!rows[0].video_file_path){
        res.status(404).json({error:"Video upload tidak ditemukan"});return;
      }
      const filePath=safeFinalPath(videoStorage.root,rows[0].video_file_path);
      if(!filePath){res.status(404).json({error:"Video tidak ditemukan"});return;}
      await streamMp4(filePath,req,res,false);
    }catch{
      res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
    }
  });

  router.get("/me", async (req: AuthRequest, res: Response) => {
    const [rows] = await pool.query(
      "SELECT id, name, display_name, email, role, is_active, last_login_at, created_at, updated_at FROM admins WHERE id = ?",
      [req.adminId]
    ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    if (!rows.length) { res.status(401).json({ error: "Token tidak ada atau tidak valid" }); return; }
    res.json(userResponse(rows[0]));
  });

  router.get("/users", requireAdmin, async (_req: AuthRequest, res: Response) => {
    const [rows] = await pool.query("SELECT id,name,display_name,email,role,is_active,last_login_at,created_at,updated_at FROM admins ORDER BY id") as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    res.json(rows.map((row) => userResponse(row)));
  });

  router.post("/users", requireAdmin, async (req: AuthRequest, res: Response) => {
    const { email, password, role, display_name } = req.body ?? {};
    if (typeof email !== "string" || !email.trim() || typeof password !== "string" || password.length < 8) {
      res.status(400).json({ error: "Email dan password minimal 8 karakter wajib diisi" }); return;
    }
    if (role !== "editor" && role !== "admin") { res.status(400).json({ error: "Peran hanya editor atau admin" }); return; }
    if (display_name !== undefined && (typeof display_name !== "string" || display_name.length > 200)) {
      res.status(400).json({ error: "Nama tampilan tidak valid" }); return;
    }
    try {
      const hash = await bcrypt.hash(password, 12);
      const [result] = await pool.query(
        "INSERT INTO admins (name, display_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?, 1)",
        [display_name || email.trim().split("@")[0], display_name || null, email.trim().toLowerCase(), hash, role]
      ) as [mysql.ResultSetHeader, mysql.FieldPacket[]];
      res.status(201).json({ id: result.insertId });
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_DUP_ENTRY") {
        res.status(409).json({ error: "Email sudah digunakan" }); return;
      }
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  router.put("/users/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ error: "ID pengguna tidak valid" }); return; }
    const [rows] = await pool.query("SELECT * FROM admins WHERE id=?", [id]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    if (!rows.length) { res.status(404).json({ error: "Pengguna tidak ditemukan" }); return; }
    const user = rows[0];
    const body = req.body ?? {};
    if (Object.keys(body).length === 0) { res.status(400).json({ error: "Tidak ada field yang diubah" }); return; }
    if (id === req.adminId && (body.role === "editor" || body.is_active === false)) {
      res.status(400).json({ error: "Admin tidak boleh menonaktifkan atau menurunkan perannya sendiri" }); return;
    }
    if (body.role && body.role !== "editor" && body.role !== "admin") { res.status(400).json({ error: "Peran hanya editor atau admin" }); return; }
    if (body.is_active === false) {
      const [count] = await pool.query("SELECT COUNT(*) AS c FROM admins WHERE role='admin' AND is_active=1") as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (user.role === "admin" && count[0].c <= 1) { res.status(400).json({ error: "Admin aktif terakhir tidak boleh dinonaktifkan" }); return; }
    }
    if (body.role === "editor" && user.role === "admin") {
      const [count] = await pool.query("SELECT COUNT(*) AS c FROM admins WHERE role='admin' AND is_active=1") as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (count[0].c <= 1) { res.status(400).json({ error: "Admin aktif terakhir tidak boleh diturunkan" }); return; }
    }
    const fields: string[] = [];
    const values: unknown[] = [];
    if (body.display_name !== undefined) { fields.push("display_name=?"); values.push(typeof body.display_name === "string" ? body.display_name : null); }
    if (body.role !== undefined) { fields.push("role=?"); values.push(body.role); }
    if (body.is_active !== undefined) { fields.push("is_active=?"); values.push(body.is_active ? 1 : 0); }
    if (body.password !== undefined) {
      if (typeof body.password !== "string" || body.password.length < 8) { res.status(400).json({ error: "Password minimal 8 karakter" }); return; }
      fields.push("password_hash=?"); values.push(await bcrypt.hash(body.password, 12));
    }
    if (!fields.length) { res.status(400).json({ error: "Tidak ada field yang diubah" }); return; }
    values.push(id);
    await pool.query(`UPDATE admins SET ${fields.join(",")} WHERE id=?`, values);
    res.json({ ok: true });
  });

  router.delete("/users/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ error: "ID pengguna tidak valid" }); return; }
    if (id === req.adminId) { res.status(400).json({ error: "Admin tidak boleh menonaktifkan dirinya sendiri" }); return; }
    const [rows] = await pool.query("SELECT role,is_active FROM admins WHERE id=?", [id]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    if (!rows.length) { res.status(404).json({ error: "Pengguna tidak ditemukan" }); return; }
    if (rows[0].role === "admin") {
      const [count] = await pool.query("SELECT COUNT(*) AS c FROM admins WHERE role='admin' AND is_active=1") as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (count[0].c <= 1) { res.status(400).json({ error: "Admin aktif terakhir tidak boleh dinonaktifkan" }); return; }
    }
    await pool.query("UPDATE admins SET is_active=0 WHERE id=?", [id]);
    res.json({ ok: true });
  });

  router.get("/categories", async (_req: AuthRequest, res: Response) => {
    const [rows] = await pool.query("SELECT id,slug,name,sort_order,is_active FROM categories ORDER BY sort_order ASC,name ASC");
    res.json(rows);
  });

  router.post("/categories", requireAdmin, async (req: AuthRequest, res: Response) => {
    const { name, slug, sort_order, is_active } = req.body ?? {};
    if (typeof name !== "string" || !name.trim() || name.length > 100) { res.status(400).json({ error: "Nama kategori tidak valid" }); return; }
    if (typeof slug !== "string" || !isValidSlug(slug) || slug.length > 50) { res.status(400).json({ error: "Slug kategori tidak valid" }); return; }
    try {
      const [result] = await pool.query(
        "INSERT INTO categories (name,slug,sort_order,is_active) VALUES (?,?,?,?)",
        [name.trim(), slug, Number.isInteger(sort_order) ? sort_order : 0, is_active === false ? 0 : 1]
      ) as [mysql.ResultSetHeader, mysql.FieldPacket[]];
      res.status(201).json({ id: result.insertId, slug });
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_DUP_ENTRY") {
        res.status(409).json({ error: "Nama atau slug kategori sudah digunakan" }); return;
      }
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  router.put("/categories/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ error: "ID kategori tidak valid" }); return; }
    const body = req.body ?? {};
    if (!Object.keys(body).length) { res.status(400).json({ error: "Tidak ada field yang diubah" }); return; }
    const fields: string[] = [];
    const values: unknown[] = [];
    if (body.name !== undefined) { if (typeof body.name !== "string" || !body.name.trim()) { res.status(400).json({ error:"Nama kategori tidak valid"}); return; } fields.push("name=?"); values.push(body.name.trim()); }
    if (body.slug !== undefined) { if (!isValidSlug(body.slug)) { res.status(400).json({ error:"Slug kategori tidak valid"}); return; } fields.push("slug=?"); values.push(body.slug); }
    if (body.sort_order !== undefined) { if (!Number.isInteger(body.sort_order)) { res.status(400).json({ error:"Urutan kategori tidak valid"}); return; } fields.push("sort_order=?"); values.push(body.sort_order); }
    if (body.is_active !== undefined) { if (typeof body.is_active !== "boolean") { res.status(400).json({ error:"Status kategori tidak valid"}); return; } fields.push("is_active=?"); values.push(body.is_active ? 1 : 0); }
    if (!fields.length) { res.status(400).json({ error:"Tidak ada field yang diubah"}); return; }
    values.push(id);
    try {
      const [result] = await pool.query(`UPDATE categories SET ${fields.join(",")} WHERE id=?`, values) as [mysql.ResultSetHeader, mysql.FieldPacket[]];
      if (result.affectedRows === 0) { res.status(404).json({ error:"Kategori tidak ditemukan"}); return; }
      res.json({ ok:true });
    } catch (error: unknown) {
      if (typeof error === "object" && error !== null && (error as { code?: string }).code === "ER_DUP_ENTRY") { res.status(409).json({ error:"Nama atau slug kategori sudah digunakan"}); return; }
      res.status(503).json({ error:"Database tidak tersedia, coba beberapa saat lagi"});
    }
  });

  router.delete("/categories/:id", requireAdmin, async (req: AuthRequest, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) { res.status(400).json({ error:"ID kategori tidak valid"}); return; }
    const [used] = await pool.query("SELECT COUNT(*) AS c FROM articles WHERE category_id=?", [id]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    if (used[0].c > 0) {
      await pool.query("UPDATE categories SET is_active=0 WHERE id=?", [id]);
      res.json({ ok:true, mode:"deactivated" }); return;
    }
    const [result] = await pool.query("DELETE FROM categories WHERE id=?", [id]) as [mysql.ResultSetHeader, mysql.FieldPacket[]];
    if (result.affectedRows === 0) { res.status(404).json({error:"Kategori tidak ditemukan"}); return; }
    res.json({ ok:true, mode:"deleted" });
  });

  router.post("/upload", (req: Request, res: Response) => {
    upload.single("cover")(req, res, (err) => {
      if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") { res.status(400).json({ error:"Ukuran file maksimal 2MB"}); return; }
      if (err) { res.status(400).json({error:err.message}); return; }
      if (!req.file) { res.status(400).json({error:"File cover wajib dikirim"}); return; }
      const type = detectImageType(req.file.buffer);
      if (!type) { res.status(400).json({error:"Format file tidak valid"}); return; }
      const filename = `${crypto.randomBytes(16).toString("hex")}.${type}`;
      fs.writeFileSync(path.join(uploadsDir, filename), req.file.buffer);
      res.json({ url:`/uploads/${filename}` });
    });
  });

  router.get("/stats", async (_req: AuthRequest, res: Response) => {
    const [statusRows] = await pool.query("SELECT status,COUNT(*) AS count FROM articles GROUP BY status");
    const [typeRows] = await pool.query("SELECT content_type,COUNT(*) AS count FROM articles GROUP BY content_type");
    const [categoryRows] = await pool.query(
      "SELECT c.id,c.slug,c.name,COUNT(a.id) AS count FROM categories c LEFT JOIN articles a ON a.category_id=c.id GROUP BY c.id,c.slug,c.name ORDER BY c.sort_order,c.name"
    );
    const [storageRows] = await pool.query(
      "SELECT status,COUNT(*) AS count,COALESCE(SUM(size_bytes),0) AS bytes FROM video_uploads GROUP BY status"
    ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    const usedBytes=storageRows
      .filter((row)=>["uploading","completed","attached"].includes(row.status))
      .reduce((total,row)=>total+Number(row.bytes),0);
    const quotaBytes=videoStorage.quotaBytes;
    res.json({
      by_status: statusRows,
      by_content_type: typeRows,
      by_category: categoryRows,
      video_storage:{
        used_bytes:usedBytes,
        quota_bytes:quotaBytes,
        available_bytes:Math.max(0,quotaBytes-usedBytes),
        assets_by_status:storageRows.map((row)=>({status:row.status,count:Number(row.count),bytes:Number(row.bytes)})),
      },
    });
  });

  router.get("/articles", async (req: AuthRequest, res: Response) => {
    const p = pagination(req);
    if (!p) { res.status(400).json({ error:"Parameter pagination tidak valid"}); return; }
    const where: string[] = [];
    const params: unknown[] = [];
    if (req.query.status) { if (req.query.status !== "draft" && req.query.status !== "published") { res.status(400).json({error:"Status tidak valid"}); return; } where.push("a.status=?"); params.push(req.query.status); }
    if (req.query.category) { where.push("c.slug=?"); params.push(req.query.category); }
    if (req.query.content_type) { if (req.query.content_type !== "article" && req.query.content_type !== "video") { res.status(400).json({error:"Tipe konten tidak valid"}); return; } where.push("a.content_type=?"); params.push(req.query.content_type); }
    if (req.query.author_id) { const authorId=Number(req.query.author_id); if (!Number.isInteger(authorId)||authorId<1) {res.status(400).json({error:"author_id tidak valid"});return;} where.push("a.author_id=?");params.push(authorId); }
    if (req.query.q) {
      const q=String(req.query.q); if(q.length<2||q.length>100){res.status(400).json({error:"q harus 2 sampai 100 karakter"});return;}
      // Substring LIKE, bukan FULLTEXT MATCH: pada InnoDB baris baru masuk
      // FTS pending-list dan tidak tercari sampai OPTIMIZE TABLE dijalankan.
      const escaped=q.replace(/\\/g,"\\\\").replace(/%/g,"\\%").replace(/_/g,"\\_");
      const pattern=`%${escaped}%`;
      where.push("(a.title LIKE ? OR a.excerpt LIKE ? OR a.content LIKE ? OR a.author LIKE ?)");
      params.push(pattern,pattern,pattern,pattern);
    }
    const sqlWhere=where.length?`WHERE ${where.join(" AND ")}`:"";
    const [countRows]=await pool.query(`SELECT COUNT(*) AS total FROM articles a LEFT JOIN categories c ON c.id=a.category_id ${sqlWhere}`,params) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    const [rows]=await pool.query(
      `SELECT a.*,c.id AS category_id,c.name AS category_name,c.slug AS category_slug,
       adm.id AS author_user_id,COALESCE(adm.display_name,adm.name,adm.email) AS author_name
       FROM articles a LEFT JOIN categories c ON c.id=a.category_id LEFT JOIN admins adm ON adm.id=a.author_id
       ${sqlWhere} ORDER BY a.updated_at DESC LIMIT ? OFFSET ?`,
      [...params,p.limit,p.offset]
    ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    const total=countRows[0].total;
    res.json({data:rows,pagination:{page:p.page,limit:p.limit,total,total_pages:Math.ceil(total/p.limit)}});
  });

  router.get("/articles/:id", async (req: AuthRequest, res: Response) => {
    const id=Number(req.params.id); if(!Number.isInteger(id)||id<1){res.status(400).json({error:"ID artikel tidak valid"});return;}
    const [rows]=await pool.query(
      `SELECT a.*,c.id AS category_id,c.name AS category_name,c.slug AS category_slug FROM articles a LEFT JOIN categories c ON c.id=a.category_id WHERE a.id=?`,
      [id]
    ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    if(!rows.length){res.status(404).json({error:"Artikel tidak ditemukan"});return;}
    res.json(rows[0]);
  });

  router.post("/articles", async (req: AuthRequest, res: Response) => {
    const body=req.body??{};
    if(typeof body.title!=="string"||!body.title.trim()||body.title.length>500){res.status(400).json({error:"Judul wajib diisi dan maksimal 500 karakter"});return;}
    if(body.excerpt!==undefined&&typeof body.excerpt!== "string"){res.status(400).json({error:"Ringkasan harus berupa teks"});return;}
    if(body.excerpt&&body.excerpt.length>2000){res.status(400).json({error:"Ringkasan maksimal 2000 karakter"});return;}
    if(body.content!==undefined&&typeof body.content!== "string"){res.status(400).json({error:"Isi artikel harus berupa teks"});return;}
    if(body.content&&body.content.length>100000){res.status(400).json({error:"Isi artikel maksimal 100.000 karakter"});return;}
    if(body.status!==undefined&&body.status!=="draft"&&body.status!=="published"){res.status(400).json({error:"Status hanya boleh 'draft' atau 'published'"});return;}
    const contentType=body.content_type??"article";
    if(contentType!=="article"&&contentType!=="video"){res.status(400).json({error:"Tipe konten tidak valid"});return;}
    const trustedVideoFields=["video_file_path","video_mime_type","video_size_bytes","video_duration_seconds","video_width","video_height","video_external_id","video_provider"];
    if(trustedVideoFields.some((key)=>Object.prototype.hasOwnProperty.call(body,key))){
      res.status(400).json({error:"Metadata file video hanya boleh ditetapkan server"});return;
    }
    if(body.category_id===undefined&&!body.category){res.status(400).json({error:"Kategori wajib diisi"});return;}
    let categoryId: number|null=null;
    if(body.category_id!==undefined){
      categoryId=Number(body.category_id);
      if(!Number.isInteger(categoryId)||categoryId<1){res.status(400).json({error:"category_id tidak valid"});return;}
    }
    try {
      let categoryRows:mysql.RowDataPacket[];
      if(categoryId!==null){
        [categoryRows]=await pool.query("SELECT id,name,slug,is_active FROM categories WHERE id=?",[categoryId]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      }else{
        [categoryRows]=await pool.query("SELECT id,name,slug,is_active FROM categories WHERE slug=?",[body.category]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      }
      if(!categoryRows.length||categoryRows[0].is_active!==1){res.status(400).json({error:"Kategori tidak valid atau tidak aktif"});return;}
      const cat=categoryRows[0]; categoryId=cat.id;
      let videoSource:null|"embed"|"upload"=null,provider:null|"youtube"=null,externalId:string|null=null;
      let uploadId:string|null=null;
      let videoFilePath:string|null=null,videoMimeType:string|null=null,videoSizeBytes:number|null=null;
      let videoDuration:number|null=null,videoWidth:number|null=null,videoHeight:number|null=null;
      if(contentType==="article"){
        if(["video_url","video_source_type","video_external_id","video_provider","video_upload_id"].some((key)=>Object.prototype.hasOwnProperty.call(body,key))){res.status(400).json({error:"Field video tidak boleh dikirim untuk artikel"});return;}
      }else{
        if(body.video_source_type==="upload"){
          if(body.video_url!==undefined||body.video_external_id!==undefined||body.video_provider!==undefined){res.status(400).json({error:"Field embed tidak boleh digabung dengan upload"});return;}
          if(typeof body.video_upload_id!=="string"||!isUuid(body.video_upload_id)){res.status(400).json({error:"video_upload_id tidak valid"});return;}
          uploadId=body.video_upload_id;
          videoSource="upload";
        }else if(body.video_source_type==="embed"){
          if(body.video_upload_id!==undefined||body.video_file_path!==undefined){res.status(400).json({error:"Field upload tidak boleh digabung dengan embed"});return;}
          externalId=parseYouTubeUrl(body.video_url);
          if(!externalId){res.status(400).json({error:"URL YouTube tidak valid"});return;}
          videoSource="embed";provider="youtube";
        }else{res.status(400).json({error:"Sumber video wajib embed atau upload"});return;}
      }
      const status=body.status??"draft";
      if(contentType==="video"&&videoSource==="upload"&&status==="published"&&(typeof body.cover_url!=="string"||!body.cover_url.trim())){
        res.status(400).json({error:"Video upload published wajib memiliki poster pada cover_url"});return;
      }
      const slug=await uniqueSlug(pool,toSlug(body.title));
      let publishedAt:null|string=null;
      if(status==="published"){publishedAt=typeof body.published_at==="string"&&body.published_at?body.published_at:getWIBDateTime();}
      const authorName=req.adminName||req.adminEmail||"";
      const connection=await pool.getConnection();
      let insertedId:number;
      try{
        await connection.beginTransaction();
        if(uploadId){
          const [assetRows]=await connection.query("SELECT * FROM video_uploads WHERE id=? FOR UPDATE",[uploadId]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
          if(!assetRows.length||assetRows[0].status!=="completed"||assetRows[0].article_id!==null){
            await connection.rollback();res.status(400).json({error:"Aset video harus completed dan belum terpasang"});return;
          }
          const asset=assetRows[0];
          if(asset.owner_id!==req.adminId&&req.adminRole!=="admin"){
            await connection.rollback();res.status(403).json({error:"Aset video milik pengguna lain"});return;
          }
          const finalPath=typeof asset.final_path==="string"?safeFinalPath(videoStorage.root,asset.final_path):null;
          if(!finalPath||asset.mime_type!=="video/mp4"||!fs.existsSync(finalPath)){
            await connection.rollback();res.status(400).json({error:"File aset video tidak tersedia"});return;
          }
          videoFilePath=asset.final_path;videoMimeType=asset.mime_type;videoSizeBytes=Number(asset.size_bytes);
          videoDuration=asset.duration_seconds;videoWidth=asset.width;videoHeight=asset.height;
        }
        const [result]=await connection.query(
          `INSERT INTO articles (slug,title,excerpt,content,category,category_id,author_id,author,cover_url,alt_text,published_at,status,content_type,
           video_source_type,video_provider,video_external_id,video_file_path,video_mime_type,video_size_bytes,video_duration_seconds,video_width,video_height)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [slug,body.title.trim(),body.excerpt??null,body.content??null,cat.name,categoryId,req.adminId,authorName,body.cover_url??null,body.alt_text??null,publishedAt,status,contentType,
            videoSource,provider,externalId,videoFilePath,videoMimeType,videoSizeBytes,videoDuration,videoWidth,videoHeight]
        ) as [mysql.ResultSetHeader,mysql.FieldPacket[]];
        insertedId=result.insertId;
        if(uploadId){
          const [attached]=await connection.query("UPDATE video_uploads SET status='attached',article_id=? WHERE id=? AND status='completed' AND article_id IS NULL",[insertedId,uploadId]) as [mysql.ResultSetHeader,mysql.FieldPacket[]];
          if(attached.affectedRows!==1)throw new Error("Aset video berubah selama pemasangan");
        }
        await connection.commit();
      }catch(error){
        await connection.rollback();
        throw error;
      }finally{
        connection.release();
      }
      res.status(201).json({id:insertedId!,slug});
    }catch(error:unknown){
      if(typeof error==="object"&&error!==null&&(error as {code?:string}).code==="ER_DUP_ENTRY"){res.status(409).json({error:"Slug artikel sudah digunakan"});return;}
      res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});
    }
  });

  async function uniqueSlug(pool:mysql.Pool,base:string):Promise<string>{
    let slug=base||"artikel";let counter=2;
    while(true){const [rows]=await pool.query("SELECT id FROM articles WHERE slug=?",[slug]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];if(!rows.length)return slug;slug=`${base}-${counter++}`;}
  }

  router.put("/articles/:id", async (req:AuthRequest,res:Response)=>{
    const id=Number(req.params.id);if(!Number.isInteger(id)||id<1){res.status(400).json({error:"ID artikel tidak valid"});return;}
    const [rows]=await pool.query("SELECT * FROM articles WHERE id=?",[id]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
    if(!rows.length){res.status(404).json({error:"Artikel tidak ditemukan"});return;}
    const existing=rows[0];const body=req.body??{};if(!Object.keys(body).length){res.status(400).json({error:"Tidak ada field yang diubah"});return;}
    if(body.status!==undefined&&body.status!=="draft"&&body.status!=="published"){res.status(400).json({error:"Status hanya boleh 'draft' atau 'published'"});return;}
    if(body.author_id!==undefined&&req.adminRole!=="admin"){res.status(403).json({error:"Editor tidak boleh mengubah author_id"});return;}
    if(body.content_type!==undefined&&body.content_type!==existing.content_type){res.status(400).json({error:"Tipe konten tidak boleh diubah"});return;}
    if(["video_file_path","video_mime_type","video_size_bytes","video_duration_seconds","video_width","video_height","video_external_id","video_provider"].some((key)=>Object.prototype.hasOwnProperty.call(body,key))){
      res.status(400).json({error:"Metadata video hanya boleh ditetapkan server"});return;
    }
    const fields:string[]=[];const values:unknown[]=[];
    for(const key of ["title","excerpt","content","cover_url","alt_text","status","published_at"]){if(body[key]!==undefined){fields.push(`${key}=?`);values.push(body[key]);}}
    if(body.category_id!==undefined||body.category!==undefined){
      let catRows:mysql.RowDataPacket[];
      if(body.category_id!==undefined){[catRows]=await pool.query("SELECT id,name,slug,is_active FROM categories WHERE id=?",[Number(body.category_id)]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];}
      else {[catRows]=await pool.query("SELECT id,name,slug,is_active FROM categories WHERE slug=?",[body.category]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];}
      if(!catRows.length||catRows[0].is_active!==1){res.status(400).json({error:"Kategori tidak valid atau tidak aktif"});return;}
      fields.push("category_id=?","category=?");values.push(catRows[0].id,catRows[0].name);
    }
    if(body.author_id!==undefined&&req.adminRole==="admin"){
      const authorId=Number(body.author_id);const [admins]=await pool.query("SELECT id FROM admins WHERE id=? AND is_active=1",[authorId]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(!admins.length){res.status(400).json({error:"author_id tidak valid"});return;}
      fields.push("author_id=?");values.push(authorId);
    }
    let newUploadId:string|null=null;
    let switchingToEmbed=false;
    let oldUploadId:string|null=null;
    let oldFinalPath:string|null=null;
    const hasVideoFields=["video_source_type","video_url","video_upload_id"].some((key)=>Object.prototype.hasOwnProperty.call(body,key));
    if(existing.content_type==="article"&&hasVideoFields){res.status(400).json({error:"Field video tidak boleh dikirim untuk artikel"});return;}
    if(existing.content_type==="video"){
      if(body.video_source_type==="upload"||body.video_upload_id!==undefined){
        if(body.video_source_type!=="upload"||typeof body.video_upload_id!=="string"||!isUuid(body.video_upload_id)){
          res.status(400).json({error:"video_source_type upload dan video_upload_id valid wajib dikirim bersama"});return;
        }
        if(body.video_url!==undefined){res.status(400).json({error:"Field embed tidak boleh digabung dengan upload"});return;}
        newUploadId=body.video_upload_id;
        fields.push("video_source_type=?","video_provider=NULL","video_external_id=NULL");
        values.push("upload");
      }else if(body.video_source_type==="embed"||body.video_url!==undefined){
        if(body.video_source_type!==undefined&&body.video_source_type!=="embed"){res.status(400).json({error:"Sumber video tidak valid"});return;}
        const externalId=parseYouTubeUrl(body.video_url);
        if(!externalId){res.status(400).json({error:"URL YouTube valid wajib dikirim untuk sumber embed"});return;}
        fields.push("video_source_type=?","video_provider=?","video_external_id=?","video_file_path=NULL","video_mime_type=NULL","video_size_bytes=NULL","video_duration_seconds=NULL","video_width=NULL","video_height=NULL");
        values.push("embed","youtube",externalId);
        switchingToEmbed=true;
      }else if(body.video_source_type!==undefined){
        res.status(400).json({error:"Sumber video tidak valid"});return;
      }
    }
    const nextStatus=body.status??existing.status;
    const nextCover=body.cover_url!==undefined?body.cover_url:existing.cover_url;
    const nextSource=body.video_source_type??(newUploadId?"upload":existing.video_source_type);
    if(existing.content_type==="video"&&nextStatus==="published"&&nextSource==="upload"&&(typeof nextCover!=="string"||!nextCover.trim())){
      res.status(400).json({error:"Video upload published wajib memiliki poster pada cover_url"});return;
    }
    if(body.status==="published"&&existing.status==="draft"&&!body.published_at){fields.push("published_at=?");values.push(getWIBDateTime());}
    if(!fields.length){res.status(400).json({error:"Tidak ada field yang diubah"});return;}

    let connection:mysql.PoolConnection|undefined;
    try{
      connection=await pool.getConnection();
      await connection.beginTransaction();
      const [lockedRows]=await connection.query("SELECT * FROM articles WHERE id=? FOR UPDATE",[id]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(!lockedRows.length){await connection.rollback();res.status(404).json({error:"Artikel tidak ditemukan"});return;}
      const locked=lockedRows[0];
      if(locked.content_type!==existing.content_type){await connection.rollback();res.status(409).json({error:"Artikel berubah selama pembaruan"});return;}
      const [oldAssets]=await connection.query(
        "SELECT id,final_path FROM video_uploads WHERE article_id=? AND status='attached' FOR UPDATE",[id]
      ) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      const oldAsset=oldAssets[0];
      if(newUploadId){
        const [assetRows]=await connection.query("SELECT * FROM video_uploads WHERE id=? FOR UPDATE",[newUploadId]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
        if(!assetRows.length||assetRows[0].status!=="completed"||assetRows[0].article_id!==null){
          await connection.rollback();res.status(400).json({error:"Aset video harus completed dan belum terpasang"});return;
        }
        const asset=assetRows[0];
        if(asset.owner_id!==req.adminId&&req.adminRole!=="admin"){
          await connection.rollback();res.status(403).json({error:"Aset video milik pengguna lain"});return;
        }
        const finalPath=typeof asset.final_path==="string"?safeFinalPath(videoStorage.root,asset.final_path):null;
        if(!finalPath||asset.mime_type!=="video/mp4"||!fs.existsSync(finalPath)){
          await connection.rollback();res.status(400).json({error:"File aset video tidak tersedia"});return;
        }
        fields.push("video_file_path=?","video_mime_type=?","video_size_bytes=?","video_duration_seconds=?","video_width=?","video_height=?");
        values.push(asset.final_path,asset.mime_type,Number(asset.size_bytes),asset.duration_seconds,asset.width,asset.height);
        const [attached]=await connection.query("UPDATE video_uploads SET status='attached',article_id=? WHERE id=? AND status='completed' AND article_id IS NULL",[id,newUploadId]) as [mysql.ResultSetHeader,mysql.FieldPacket[]];
        if(attached.affectedRows!==1)throw new Error("Aset video berubah selama pemasangan");
      }
      // Aset lama hanya dilepas bila sumber video diganti (ke embed atau upload baru).
      // Update tanpa field video (mis. publish/edit judul) harus mempertahankan aset terpasang.
      if(oldAsset&&(switchingToEmbed||(newUploadId&&oldAsset.id!==newUploadId))){
        oldUploadId=oldAsset.id;
        oldFinalPath=oldAsset.final_path;
        await connection.query("UPDATE video_uploads SET status='completed',article_id=NULL WHERE id=? AND article_id=?",[oldUploadId,id]);
      }
      values.push(id);
      await connection.query(`UPDATE articles SET ${fields.join(",")} WHERE id=?`,values);
      await connection.commit();
    }catch{
      if(connection)await connection.rollback();
      res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});return;
    }finally{
      connection?.release();
    }
    let cleanupPending=false;
    if(oldUploadId){
      try{
        if(oldFinalPath){
          const oldPath=safeFinalPath(videoStorage.root,oldFinalPath);
          if(!oldPath)throw new Error("Unsafe video path");
          await fs.promises.rm(oldPath,{force:true});
        }
        await pool.query("DELETE FROM video_uploads WHERE id=? AND status='completed' AND article_id IS NULL",[oldUploadId]);
      }catch{
        cleanupPending=true;
        console.error(`Video cleanup pending for upload ${oldUploadId}`);
      }
    }
    res.json({ok:true,cleanup_pending:cleanupPending});
  });

  router.delete("/articles/:id", async (req:AuthRequest,res:Response)=>{
    const id=Number(req.params.id);if(!Number.isInteger(id)||id<1){res.status(400).json({error:"ID artikel tidak valid"});return;}
    let connection:mysql.PoolConnection|undefined;
    let uploadId:string|null=null;
    let finalPath:string|null=null;
    try{
      connection=await pool.getConnection();
      await connection.beginTransaction();
      const [rows]=await connection.query("SELECT id,status,author_id FROM articles WHERE id=? FOR UPDATE",[id]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(!rows.length){await connection.rollback();res.status(404).json({error:"Artikel tidak ditemukan"});return;}
      const article=rows[0];
      if(req.adminRole==="editor"&&(!(article.status==="draft"&&article.author_id===req.adminId))){
        await connection.rollback();res.status(403).json({error:"Editor hanya boleh menghapus draf miliknya sendiri"});return;
      }
      const [assets]=await connection.query("SELECT id,final_path FROM video_uploads WHERE article_id=? AND status='attached' FOR UPDATE",[id]) as [mysql.RowDataPacket[],mysql.FieldPacket[]];
      if(assets.length){uploadId=assets[0].id;finalPath=assets[0].final_path;}
      await connection.query("DELETE FROM articles WHERE id=?",[id]);
      if(uploadId)await connection.query("UPDATE video_uploads SET status='completed',article_id=NULL WHERE id=?",[uploadId]);
      await connection.commit();
    }catch{
      if(connection)await connection.rollback();
      res.status(503).json({error:"Database tidak tersedia, coba beberapa saat lagi"});return;
    }finally{
      connection?.release();
    }
    let cleanupPending=false;
    if(uploadId){
      try{
        if(finalPath){
          const safePath=safeFinalPath(videoStorage.root,finalPath);
          if(!safePath)throw new Error("Unsafe video path");
          await fs.promises.rm(safePath,{force:true});
        }
        await pool.query("DELETE FROM video_uploads WHERE id=? AND status='completed' AND article_id IS NULL",[uploadId]);
      }catch{
        cleanupPending=true;
        console.error(`Video cleanup pending for upload ${uploadId}`);
      }
    }
    res.json({ok:true,cleanup_pending:cleanupPending});
  });

  return router;
}
