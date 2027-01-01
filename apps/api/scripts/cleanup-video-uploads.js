const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const mysql = require("mysql2/promise");

dotenv.config();

async function main() {
  const apply = process.argv.includes("--apply");
  const missing = ["DB_HOST", "DB_PORT", "DB_USER", "DB_NAME"].filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Environment wajib tidak lengkap: ${missing.join(", ")}`);

  const root = path.resolve(process.cwd(), process.env.VIDEO_UPLOAD_DIR || "uploads/videos");
  const chunksRoot = path.resolve(process.cwd(), process.env.VIDEO_UPLOAD_CHUNK_DIR || ".video-upload-chunks");
  const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME,
  });

  try {
    const [sessions] = await pool.query(
      `SELECT id,status,final_path,article_id,completed_at,expires_at
       FROM video_uploads
       WHERE (status='uploading' AND expires_at<=NOW())
          OR status IN ('cancelled','expired')
          OR (status='completed' AND article_id IS NULL AND completed_at<DATE_SUB(NOW(),INTERVAL 7 DAY))`
    );
    const referenced = new Set();
    const [allPaths] = await pool.query(
      "SELECT final_path FROM video_uploads WHERE final_path IS NOT NULL AND status IN ('completed','attached')"
    );
    for (const row of allPaths) referenced.add(row.final_path);
    const [knownSessions] = await pool.query("SELECT id FROM video_uploads");
    const knownIds = new Set(knownSessions.map((session) => session.id));

    let candidates = 0;
    for (const session of sessions) {
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(session.id)) {
        throw new Error("ID sesi upload tidak aman; cleanup dihentikan");
      }
      const chunkDir = path.join(chunksRoot, session.id);
      const finalPath = session.final_path ? path.resolve(root, session.final_path) : null;
      if (finalPath && !finalPath.startsWith(`${root}${path.sep}`)) {
        throw new Error("Path aset berada di luar direktori video; cleanup dihentikan");
      }
      console.log(`CANDIDATE session=${session.id} status=${session.status} chunks=${fs.existsSync(chunkDir)} final=${Boolean(finalPath && fs.existsSync(finalPath))}`);
      candidates++;
      if (apply) {
        fs.rmSync(chunkDir, { recursive: true, force: true });
        if (finalPath) fs.rmSync(finalPath, { force: true });
        await pool.query("DELETE FROM video_uploads WHERE id=? AND status<>'attached' AND article_id IS NULL", [session.id]);
      }
    }

    if (fs.existsSync(root)) {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        const filePath = path.join(root, entry.name);
        if (entry.isFile() && /^\.[0-9a-f-]{36}\.[0-9a-f-]{36}\.tmp$/i.test(entry.name)) {
          const stat = fs.statSync(filePath);
          if (stat.mtimeMs < Date.now() - 24 * 60 * 60 * 1000) {
            console.log(`CANDIDATE orphan-temp=${entry.name}`);
            candidates++;
            if (apply) fs.rmSync(filePath, { force: true });
          }
          continue;
        }
        if (!entry.isFile() || !/^[0-9a-f-]+\.mp4$/i.test(entry.name)) continue;
        const relative = entry.name;
        const stat = fs.statSync(filePath);
        const oldEnough = stat.mtimeMs < Date.now() - 7 * 24 * 60 * 60 * 1000;
        if (!referenced.has(relative) && oldEnough) {
          console.log(`CANDIDATE orphan-final=${relative}`);
          candidates++;
          if (apply) fs.rmSync(filePath, { force: true });
        }
      }
    }

    if (fs.existsSync(chunksRoot)) {
      for (const entry of fs.readdirSync(chunksRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(entry.name) || knownIds.has(entry.name)) continue;
        const chunkDir = path.join(chunksRoot, entry.name);
        const stat = fs.statSync(chunkDir);
        if (stat.mtimeMs < Date.now() - 24 * 60 * 60 * 1000) {
          console.log(`CANDIDATE orphan-chunks=${entry.name}`);
          candidates++;
          if (apply) fs.rmSync(chunkDir, { recursive: true, force: true });
        }
      }
    }

    console.log(`MODE=${apply ? "apply" : "dry-run"} candidates=${candidates}`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
