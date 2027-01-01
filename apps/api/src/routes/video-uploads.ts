import { Router, Response, NextFunction } from "express";
import crypto from "crypto";
import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";
import { AuthRequest, createAuthMiddleware } from "../middleware/auth";
import {
  DEFAULT_CHUNK_SIZE,
  MAX_CHUNK_SIZE,
  MAX_VIDEO_BYTES,
  MIN_CHUNK_SIZE,
  getAvailableBytes,
  getVideoStoragePaths,
  isUuid,
  probeVideo,
  safeFinalPath,
} from "../lib/video-storage";

export function createVideoUploadRouter(pool: mysql.Pool): Router {
  const router = Router();
  const paths = getVideoStoragePaths();
  fs.mkdirSync(paths.root, { recursive: true });
  fs.mkdirSync(paths.chunks, { recursive: true });
  router.use(createAuthMiddleware(pool));

  async function getOwnedUpload(id: string, req: AuthRequest, res: Response): Promise<mysql.RowDataPacket | null> {
    if (!isUuid(id)) {
      res.status(400).json({ error: "ID upload tidak valid" });
      return null;
    }
    const [rows] = await pool.query("SELECT * FROM video_uploads WHERE id=?", [id]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
    if (!rows.length) {
      res.status(404).json({ error: "Sesi upload tidak ditemukan" });
      return null;
    }
    if (rows[0].owner_id !== req.adminId && req.adminRole !== "admin") {
      res.status(403).json({ error: "Sesi upload milik pengguna lain" });
      return null;
    }
    return rows[0];
  }

  async function expireIfNeeded(session: mysql.RowDataPacket): Promise<boolean> {
    if (session.status === "uploading" && new Date(session.expires_at).getTime() <= Date.now()) {
      await pool.query("UPDATE video_uploads SET status='expired' WHERE id=? AND status='uploading'", [session.id]);
      return true;
    }
    return session.status === "expired";
  }

  async function getReceivedChunks(session: mysql.RowDataPacket): Promise<{ indices: number[]; bytes: number }> {
    const directory = path.join(paths.chunks, session.id);
    let names: string[] = [];
    try {
      names = await fs.promises.readdir(directory);
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") return { indices: [], bytes: 0 };
      throw error;
    }
    const indices = names
      .filter((name) => /^\d+\.part$/.test(name))
      .map((name) => Number(name.slice(0, -5)))
      .filter((index) => Number.isInteger(index) && index >= 0 && index < session.total_chunks)
      .sort((a, b) => a - b);
    let bytes = 0;
    for (const index of indices) {
      const stat = await fs.promises.stat(path.join(directory, `${index}.part`));
      bytes += stat.size;
    }
    return { indices, bytes };
  }

  router.post("/", async (req: AuthRequest, res: Response) => {
    const { filename, mime_type, size_bytes, chunk_size } = req.body ?? {};
    if (typeof filename !== "string" || !filename.trim() || filename.length > 255 ||
        path.extname(filename).toLowerCase() !== ".mp4" || mime_type !== "video/mp4") {
      res.status(400).json({ error: "File harus berekstensi .mp4 dengan MIME video/mp4" });
      return;
    }
    if (!Number.isSafeInteger(size_bytes) || size_bytes <= 0) {
      res.status(400).json({ error: "size_bytes harus bilangan bulat positif" });
      return;
    }
    if (size_bytes > MAX_VIDEO_BYTES) {
      res.status(413).json({ error: "Ukuran video maksimum 200 MiB; gunakan embed YouTube untuk video yang lebih besar" });
      return;
    }
    const selectedChunkSize = chunk_size === undefined ? DEFAULT_CHUNK_SIZE : chunk_size;
    if (!Number.isSafeInteger(selectedChunkSize) || selectedChunkSize < MIN_CHUNK_SIZE || selectedChunkSize > MAX_CHUNK_SIZE) {
      res.status(400).json({ error: "chunk_size harus antara 64 KiB dan 10 MiB" });
      return;
    }

    let connection: mysql.PoolConnection | undefined;
    try {
      const freeBytes = await getAvailableBytes(paths.root);
      if (freeBytes !== null && freeBytes < size_bytes) {
        res.status(507).json({ error: "Ruang disk tidak cukup untuk sesi upload" });
        return;
      }
      connection = await pool.getConnection();
      const [lockRows] = await connection.query("SELECT GET_LOCK('the_jogja_sun_video_quota', 5) AS acquired") as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (lockRows[0].acquired !== 1) {
        res.status(503).json({ error: "Kuota video sedang sibuk, coba kembali" });
        return;
      }
      const [usageRows] = await connection.query(
        "SELECT COALESCE(SUM(size_bytes),0) AS used FROM video_uploads WHERE status IN ('uploading','completed','attached')"
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (Number(usageRows[0].used) + size_bytes > paths.quotaBytes) {
        await connection.query("SELECT RELEASE_LOCK('the_jogja_sun_video_quota')");
        res.status(507).json({ error: "Kuota storage video tidak cukup" });
        return;
      }
      const uploadId = crypto.randomUUID();
      const totalChunks = Math.ceil(size_bytes / selectedChunkSize);
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
      const safeName = path.basename(filename).replace(/[^\p{L}\p{N}._ -]/gu, "_");
      await connection.query(
        `INSERT INTO video_uploads (id,owner_id,status,original_filename,mime_type,size_bytes,chunk_size,total_chunks,expires_at)
         VALUES (?,?,'uploading',?,'video/mp4',?,?,?,?)`,
        [uploadId, req.adminId, safeName, size_bytes, selectedChunkSize, totalChunks, expiresAt]
      );
      await connection.query("SELECT RELEASE_LOCK('the_jogja_sun_video_quota')");
      res.status(201).json({
        upload_id: uploadId,
        chunk_size: selectedChunkSize,
        total_chunks: totalChunks,
        expires_at: expiresAt.toISOString(),
        status: "uploading",
        received_chunks: [],
      });
    } catch {
      if (connection) await connection.query("SELECT RELEASE_LOCK('the_jogja_sun_video_quota')").catch(() => undefined);
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    } finally {
      connection?.release();
    }
  });

  router.put("/:id/chunks/:index", (req: AuthRequest, res: Response, next: NextFunction) => {
    const raw = require("express").raw({ type: "application/octet-stream", limit: `${MAX_CHUNK_SIZE}b` });
    raw(req, res, async (parseError: unknown) => {
      if (parseError) {
        const status = typeof parseError === "object" && parseError !== null && "status" in parseError
          ? Number((parseError as { status: number }).status) : 400;
        res.status(status === 413 ? 413 : 400).json({ error: "Chunk request tidak valid atau melebihi 10 MiB" });
        return;
      }
      try {
        const index = Number(req.params.index);
        if (!/^(0|[1-9]\d*)$/.test(req.params.index)) {
          res.status(400).json({ error: "Index chunk tidak valid" });
          return;
        }
        const session = await getOwnedUpload(req.params.id, req, res);
        if (!session) return;
        if (await expireIfNeeded(session)) {
          res.status(410).json({ error: "Sesi upload kedaluwarsa" });
          return;
        }
        if (session.status !== "uploading") {
          res.status(409).json({ error: "Sesi tidak menerima chunk pada status ini" });
          return;
        }
        if (index < 0 || index >= session.total_chunks) {
          res.status(400).json({ error: "Index chunk di luar rentang" });
          return;
        }
        if (!Buffer.isBuffer(req.body)) {
          res.status(400).json({ error: "Body harus application/octet-stream" });
          return;
        }
        const expectedSize = index === session.total_chunks - 1
          ? session.size_bytes - session.chunk_size * (session.total_chunks - 1)
          : session.chunk_size;
        if (req.body.length !== expectedSize) {
          res.status(400).json({ error: `Ukuran chunk harus tepat ${expectedSize} byte` });
          return;
        }
        const checksum = req.header("X-Chunk-SHA256")?.toLowerCase();
        if (!checksum || !/^[a-f0-9]{64}$/.test(checksum)) {
          res.status(400).json({ error: "Header X-Chunk-SHA256 wajib berisi SHA-256 hex" });
          return;
        }
        const actual = crypto.createHash("sha256").update(req.body).digest("hex");
        if (actual !== checksum) {
          res.status(400).json({ error: "Checksum chunk tidak cocok" });
          return;
        }
        const directory = path.join(paths.chunks, session.id);
        await fs.promises.mkdir(directory, { recursive: true });
        const destination = path.join(directory, `${index}.part`);
        try {
          const existing = await fs.promises.readFile(destination);
          if (crypto.createHash("sha256").update(existing).digest("hex") !== actual) {
            res.status(409).json({ error: "Index chunk sudah dipakai dengan isi berbeda" });
            return;
          }
          res.json({ ok: true, index, repeated: true });
          return;
        } catch (error) {
          if (!(error instanceof Error) || !("code" in error) || error.code !== "ENOENT") throw error;
        }
        const temporary = `${destination}.${crypto.randomUUID()}.tmp`;
        try {
          await fs.promises.writeFile(temporary, req.body, { flag: "wx" });
          try {
            await fs.promises.link(temporary, destination);
          } catch (error) {
            if (error instanceof Error && "code" in error && error.code === "EEXIST") {
              const existing = await fs.promises.readFile(destination);
              if (crypto.createHash("sha256").update(existing).digest("hex") === actual) {
                res.json({ ok: true, index, repeated: true });
                return;
              }
              res.status(409).json({ error: "Index chunk sudah dipakai dengan isi berbeda" });
              return;
            }
            throw error;
          }
          const [currentRows] = await pool.query("SELECT status FROM video_uploads WHERE id=?", [session.id]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
          if (!currentRows.length || currentRows[0].status !== "uploading") {
            await fs.promises.rm(destination, { force: true });
            res.status(409).json({ error: "Sesi upload tidak lagi menerima chunk" });
            return;
          }
          res.json({ ok: true, index, repeated: false });
        } finally {
          await fs.promises.rm(temporary, { force: true });
        }
      } catch {
        res.status(503).json({ error: "Gagal menyimpan chunk" });
      }
    });
  });

  router.get("/:id", async (req: AuthRequest, res: Response) => {
    try {
      const session = await getOwnedUpload(req.params.id, req, res);
      if (!session) return;
      const expired = await expireIfNeeded(session);
      const received = await getReceivedChunks(session);
      res.json({
        upload_id: session.id,
        status: expired ? "expired" : session.status,
        size_bytes: Number(session.size_bytes),
        chunk_size: session.chunk_size,
        total_chunks: session.total_chunks,
        received_chunks: received.indices,
        received_bytes: received.bytes,
        expires_at: session.expires_at,
        completed_at: session.completed_at,
        sha256: session.sha256,
        metadata: session.status === "completed" || session.status === "attached" ? {
          duration_seconds: session.duration_seconds,
          width: session.width,
          height: session.height,
          video_codec: session.video_codec,
          audio_codec: session.audio_codec,
        } : null,
      });
    } catch {
      res.status(503).json({ error: "Database tidak tersedia, coba beberapa saat lagi" });
    }
  });

  router.post("/:id/complete", async (req: AuthRequest, res: Response) => {
    if (!isUuid(req.params.id)) { res.status(400).json({ error: "ID upload tidak valid" }); return; }
    let connection: mysql.PoolConnection | undefined;
    let tempPath: string | null = null;
    let finalPath: string | null = null;
    let lockName: string | null = null;
    try {
      connection = await pool.getConnection();
      lockName = `video_complete_${req.params.id}`;
      const [lockRows] = await connection.query("SELECT GET_LOCK(?, 5) AS acquired", [lockName]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (lockRows[0].acquired !== 1) { res.status(503).json({ error: "Finalisasi sedang berjalan" }); return; }
      const session = await getOwnedUpload(req.params.id, req, res);
      if (!session) return;
      if (session.status === "completed" || session.status === "attached") {
        res.json({
          upload_id: session.id,
          status: session.status,
          size_bytes: Number(session.size_bytes),
          sha256: session.sha256,
          metadata: {
            duration_seconds: session.duration_seconds,
            width: session.width,
            height: session.height,
            video_codec: session.video_codec,
            audio_codec: session.audio_codec,
          },
        });
        return;
      }
      if (await expireIfNeeded(session)) { res.status(410).json({ error: "Sesi upload kedaluwarsa" }); return; }
      if (session.status !== "uploading") { res.status(409).json({ error: "Sesi tidak dapat difinalisasi" }); return; }
      const received = await getReceivedChunks(session);
      if (received.indices.length !== session.total_chunks || received.bytes !== Number(session.size_bytes)) {
        res.status(409).json({ error: "Semua chunk harus diterima sebelum finalisasi" });
        return;
      }
      const freeBytes = await getAvailableBytes(paths.root);
      if (freeBytes !== null && freeBytes < Number(session.size_bytes)) {
        res.status(507).json({ error: "Ruang disk tidak cukup untuk finalisasi" });
        return;
      }
      tempPath = path.join(paths.root, `.${session.id}.${crypto.randomUUID()}.tmp`);
      const handle = await fs.promises.open(tempPath, "wx");
      const hash = crypto.createHash("sha256");
      let position = 0;
      try {
        for (let index = 0; index < session.total_chunks; index++) {
          const chunkPath = path.join(paths.chunks, session.id, `${index}.part`);
          const buffer = await fs.promises.readFile(chunkPath);
          hash.update(buffer);
          await handle.write(buffer, 0, buffer.length, position);
          position += buffer.length;
        }
        await handle.sync();
      } finally {
        await handle.close();
      }
      if (position !== Number(session.size_bytes)) throw new Error("Ukuran file hasil gabung tidak cocok");
      const metadata = await probeVideo(tempPath);
      const sha256 = hash.digest("hex");
      const relativeFinalPath = `${crypto.randomUUID()}.mp4`;
      finalPath = safeFinalPath(paths.root, relativeFinalPath);
      if (!finalPath) throw new Error("Path penyimpanan final tidak valid");
      await fs.promises.rename(tempPath, finalPath);
      tempPath = null;
      const [result] = await connection.query(
        `UPDATE video_uploads SET status='completed',final_path=?,sha256=?,duration_seconds=?,width=?,height=?,
         video_codec=?,audio_codec=?,completed_at=NOW() WHERE id=? AND status='uploading'`,
        [relativeFinalPath, sha256, metadata.durationSeconds, metadata.width, metadata.height, metadata.videoCodec, metadata.audioCodec, session.id]
      ) as [mysql.ResultSetHeader, mysql.FieldPacket[]];
      if (result.affectedRows !== 1) throw new Error("Status sesi berubah saat finalisasi");
      let cleanupPending = false;
      try {
        await fs.promises.rm(path.join(paths.chunks, session.id), { recursive: true, force: true });
      } catch {
        cleanupPending = true;
        console.error(`Video chunk cleanup pending for upload ${session.id}`);
      }
      res.json({
        upload_id: session.id,
        status: "completed",
        size_bytes: Number(session.size_bytes),
        sha256,
        validator: metadata.validator,
        cleanup_pending: cleanupPending,
        metadata: {
          duration_seconds: metadata.durationSeconds,
          width: metadata.width,
          height: metadata.height,
          video_codec: metadata.videoCodec,
          audio_codec: metadata.audioCodec,
        },
      });
    } catch (error) {
      if (tempPath) await fs.promises.rm(tempPath, { force: true }).catch(() => undefined);
      if (finalPath) await fs.promises.rm(finalPath, { force: true }).catch(() => undefined);
      if (error instanceof Error && error.name === "FFPROBE_UNAVAILABLE") {
        res.status(503).json({ error: error.message });
      } else {
        res.status(400).json({ error: error instanceof Error ? error.message : "Validasi MP4 gagal" });
      }
    } finally {
      if (connection && lockName) await connection.query("SELECT RELEASE_LOCK(?)", [lockName]).catch(() => undefined);
      connection?.release();
    }
  });

  router.delete("/:id", async (req: AuthRequest, res: Response) => {
    let connection: mysql.PoolConnection | undefined;
    let sessionId: string | null = null;
    let finalPath: string | null = null;
    try {
      if (!isUuid(req.params.id)) { res.status(400).json({ error: "ID upload tidak valid" }); return; }
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [rows] = await connection.query("SELECT * FROM video_uploads WHERE id=? FOR UPDATE", [req.params.id]) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (!rows.length) { await connection.rollback(); res.status(404).json({ error: "Sesi upload tidak ditemukan" }); return; }
      const session = rows[0];
      if (session.owner_id !== req.adminId && req.adminRole !== "admin") {
        await connection.rollback(); res.status(403).json({ error: "Sesi upload milik pengguna lain" }); return;
      }
      if (session.status === "attached" || session.article_id !== null) {
        await connection.rollback();
        res.status(409).json({ error: "Aset terpasang tidak dapat dihapus lewat endpoint upload" });
        return;
      }
      sessionId = session.id;
      finalPath = session.final_path;
      await connection.query("UPDATE video_uploads SET status='cancelled' WHERE id=? AND status<>'attached'", [session.id]);
      await connection.commit();
    } catch {
      if (connection) await connection.rollback();
      res.status(503).json({ error: "Gagal membatalkan sesi upload" });
      return;
    } finally {
      connection?.release();
    }

    let cleanupPending = false;
    try {
      if (finalPath) {
        const resolved = safeFinalPath(paths.root, finalPath);
        if (resolved) await fs.promises.rm(resolved, { force: true });
      }
      if (sessionId) await fs.promises.rm(path.join(paths.chunks, sessionId), { recursive: true, force: true });
      if (sessionId) await pool.query("DELETE FROM video_uploads WHERE id=? AND status='cancelled'", [sessionId]);
    } catch {
      cleanupPending = true;
      if (sessionId) console.error(`Video cleanup pending for upload ${sessionId}`);
    }
    res.json({ ok: true, status: "cancelled", cleanup_pending: cleanupPending });
  });

  return router;
}
