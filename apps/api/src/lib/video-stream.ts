import fs from "fs";
import { Request, Response } from "express";

export async function streamMp4(filePath: string, req: Request, res: Response, isPublic: boolean): Promise<void> {
  let stat: fs.Stats;
  try {
    stat = await fs.promises.stat(filePath);
  } catch (error) {
    if (error instanceof Error && "code" in error && (error.code === "ENOENT" || error.code === "ENOTDIR")) {
      res.status(404).json({ error: "File video tidak ditemukan" });
    } else {
      res.status(503).json({ error: "Penyimpanan video tidak tersedia" });
    }
    return;
  }
  if (!stat.isFile()) {
    res.status(404).json({ error: "File video tidak ditemukan" });
    return;
  }

  const headers: Record<string, string> = {
    "Accept-Ranges": "bytes",
    "Content-Type": "video/mp4",
    "Cache-Control": isPublic ? "public, max-age=3600" : "private, no-store",
  };
  const range = req.header("Range");
  let start = 0;
  let end = stat.size - 1;
  let status = 200;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
    if (!match || (!match[1] && !match[2])) {
      res.setHeader("Content-Range", `bytes */${stat.size}`);
      res.status(416).end();
      return;
    }
    if (!match[1]) {
      const suffix = Number(match[2]);
      if (!Number.isSafeInteger(suffix) || suffix <= 0) {
        res.setHeader("Content-Range", `bytes */${stat.size}`);
        res.status(416).end();
        return;
      }
      start = Math.max(0, stat.size - suffix);
    } else {
      start = Number(match[1]);
      end = match[2] ? Number(match[2]) : stat.size - 1;
    }
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 ||
        end < start || start >= stat.size) {
      res.setHeader("Content-Range", `bytes */${stat.size}`);
      res.status(416).end();
      return;
    }
    end = Math.min(end, stat.size - 1);
    status = 206;
    headers["Content-Range"] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers["Content-Length"] = String(end - start + 1);
  if (req.method === "HEAD") {
    res.writeHead(status, headers);
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath, { start, end });
  stream.on("error", (error) => {
    if (!res.headersSent && "code" in error && error.code === "ENOENT") res.status(404).end();
    else if (!res.headersSent) res.status(503).json({ error: "Penyimpanan video tidak tersedia" });
    else res.destroy();
  });
  stream.once("open", () => {
    res.writeHead(status, headers);
    stream.pipe(res);
  });
}
