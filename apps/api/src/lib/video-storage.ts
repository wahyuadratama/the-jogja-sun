import fs from "fs";
import path from "path";
import { spawn } from "child_process";
import { parseMp4 } from "./mp4-parser";

export const MAX_VIDEO_BYTES = 200 * 1024 * 1024;
export const DEFAULT_CHUNK_SIZE = 5 * 1024 * 1024;
export const MIN_CHUNK_SIZE = 64 * 1024;
export const MAX_CHUNK_SIZE = 10 * 1024 * 1024;
export const DEFAULT_VIDEO_QUOTA_BYTES = 10 * 1024 * 1024 * 1024;

export interface VideoStoragePaths {
  root: string;
  chunks: string;
  quotaBytes: number;
}

export function getVideoStoragePaths(): VideoStoragePaths {
  const root = path.resolve(process.cwd(), process.env.VIDEO_UPLOAD_DIR || "uploads/videos");
  const chunks = path.resolve(process.cwd(), process.env.VIDEO_UPLOAD_CHUNK_DIR || ".video-upload-chunks");
  const quotaValue = Number(process.env.VIDEO_STORAGE_QUOTA_BYTES || DEFAULT_VIDEO_QUOTA_BYTES);
  if (!Number.isSafeInteger(quotaValue) || quotaValue < MAX_VIDEO_BYTES) {
    throw new Error("VIDEO_STORAGE_QUOTA_BYTES harus minimal 209715200 byte");
  }
  return { root, chunks, quotaBytes: quotaValue };
}

export function safeFinalPath(root: string, relativePath: string): string | null {
  if (path.isAbsolute(relativePath)) return null;
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, relativePath);
  if (!resolved.startsWith(`${resolvedRoot}${path.sep}`)) return null;
  return resolved;
}

export async function getAvailableBytes(directory: string): Promise<number | null> {
  const statfs = (fs.promises as typeof fs.promises & {
    statfs?: (path: string) => Promise<{ bavail: number | bigint; bsize: number | bigint }>;
  }).statfs;
  if (!statfs) return null;
  try {
    const stats = await statfs(directory);
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}

export interface VideoMetadata {
  durationSeconds: number;
  width: number;
  height: number;
  videoCodec: string;
  audioCodec: string | null;
  validator: "ffprobe" | "builtin-mp4-parser";
}

export async function probeVideo(filePath: string): Promise<VideoMetadata> {
  const executable = process.env.FFPROBE_PATH?.trim();
  if (!executable) return parseMp4(filePath, MAX_VIDEO_BYTES);

  let file: fs.promises.FileHandle;
  try {
    file = await fs.promises.open(filePath, "r");
  } catch {
    throw new Error("File MP4 tidak dapat dibaca");
  }
  try {
    const header = Buffer.alloc(24);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    if (bytesRead < 12 || header.toString("ascii", 4, 8) !== "ftyp") {
      throw new Error("Container MP4 tidak valid");
    }
    const fileStat = await file.stat();
    const shortBoxSize = header.readUInt32BE(0);
    const boxSize = shortBoxSize === 1
      ? header.readUInt32BE(8) * 0x100000000 + header.readUInt32BE(12)
      : shortBoxSize;
    const minimumSize = shortBoxSize === 1 ? 24 : 16;
    if (boxSize < minimumSize || boxSize > fileStat.size) throw new Error("Header MP4 tidak valid");
  } finally {
    await file.close();
  }

  const output = await new Promise<string>((resolve, reject) => {
    const child = spawn(executable, [
      "-v", "error", "-f", "mp4", "-show_entries",
      "format=duration:stream=codec_name,codec_type,width,height",
      "-of", "json", filePath,
    ], { windowsHide: true, shell: false });
    let stdout = "";
    let stderr = "";
    const timeout = setTimeout(() => child.kill(), 20000);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk;
      if (stdout.length > 1024 * 1024) child.kill();
    });
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk;
      if (stderr.length > 64 * 1024) child.kill();
    });
    child.on("error", () => {
      clearTimeout(timeout);
      const unavailable = new Error("ffprobe executable tidak dapat dijalankan; periksa FFPROBE_PATH");
      unavailable.name = "FFPROBE_UNAVAILABLE";
      reject(unavailable);
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new Error("ffprobe menolak file MP4 atau metadata tidak dapat dibaca"));
      } else {
        resolve(stdout);
      }
    });
  });

  let parsed: {
    format?: { duration?: string };
    streams?: Array<{ codec_name?: string; codec_type?: string; width?: number; height?: number }>;
  };
  try {
    parsed = JSON.parse(output) as {
      format?: { duration?: string };
      streams?: Array<{ codec_name?: string; codec_type?: string; width?: number; height?: number }>;
    };
  } catch {
    throw new Error("Metadata JSON dari ffprobe tidak valid");
  }
  const video = parsed.streams?.find((stream) => stream.codec_type === "video");
  const audio = parsed.streams?.find((stream) => stream.codec_type === "audio");
  const duration = Number(parsed.format?.duration);
  if (!video || video.codec_name !== "h264" || !Number.isFinite(duration) ||
      duration <= 0 || duration > 7 * 24 * 60 * 60 ||
      !Number.isInteger(video.width) || !Number.isInteger(video.height) ||
      !video.width || !video.height || video.width > 16384 || video.height > 16384) {
    throw new Error("MP4 harus memiliki video H.264 dengan durasi dan dimensi valid");
  }
  if (audio && audio.codec_name !== "aac") throw new Error("Audio video harus memakai codec AAC");
  return {
    durationSeconds: Math.ceil(duration),
    width: video.width,
    height: video.height,
    videoCodec: video.codec_name,
    audioCodec: audio?.codec_name ?? null,
    validator: "ffprobe",
  };
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
