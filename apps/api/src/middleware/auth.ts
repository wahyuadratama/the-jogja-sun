import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import mysql from "mysql2/promise";

export interface AuthRequest extends Request {
  adminId?: number;
  adminEmail?: string;
  adminRole?: "editor" | "admin";
  adminName?: string;
}

export function createAuthMiddleware(pool: mysql.Pool) {
  return async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      res.status(401).json({ error: "Token tidak ada atau tidak valid" });
      return;
    }
    try {
      const secret = process.env.JWT_SECRET;
      if (!secret) {
        res.status(401).json({ error: "Token tidak ada atau tidak valid" });
        return;
      }
      const payload = jwt.verify(header.slice(7), secret);
      if (typeof payload === "string") {
        res.status(401).json({ error: "Token tidak ada atau tidak valid" });
        return;
      }
      const sub = payload.sub;
      const id = typeof sub === "string" || typeof sub === "number" ? Number(sub) : Number.NaN;
      if (!Number.isSafeInteger(id) || id < 1) {
        res.status(401).json({ error: "Token tidak ada atau tidak valid" });
        return;
      }
      const [rows] = await pool.query(
        "SELECT id, name, display_name, email, role, is_active FROM admins WHERE id = ?",
        [id]
      ) as [mysql.RowDataPacket[], mysql.FieldPacket[]];
      if (rows.length === 0 || rows[0].is_active !== 1) {
        res.status(401).json({ error: "Token tidak ada atau tidak valid" });
        return;
      }
      req.adminId = rows[0].id;
      req.adminEmail = rows[0].email;
      req.adminRole = rows[0].role;
      req.adminName = rows[0].display_name || rows[0].name || rows[0].email.split("@")[0];
      next();
    } catch {
      res.status(401).json({ error: "Token tidak ada atau tidak valid" });
    }
  };
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (req.adminRole !== "admin") {
    res.status(403).json({ error: "Hak akses admin diperlukan" });
    return;
  }
  next();
}
