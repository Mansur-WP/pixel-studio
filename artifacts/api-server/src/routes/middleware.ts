import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const SECRET = process.env.JWT_SECRET || "dev_fallback_secret_change_me_in_production";

export interface AuthRequest extends Request {
  user?: { id: string; role: string };
}

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"];
  if (!authHeader) return res.status(401).json({ success: false, message: "Access denied. No authorization token was provided." });
  if (!authHeader.startsWith("Bearer ")) return res.status(401).json({ success: false, message: "Invalid token format." });

  const token = authHeader.split(" ")[1];
  if (!token || token.trim() === "") return res.status(401).json({ success: false, message: "Access denied. Token is empty." });

  try {
    const decoded = jwt.verify(token, SECRET) as { id: string; role: string };
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ success: false, message: "Invalid or expired token. Please log in again." });
  }
};

export const requireRole = (role: string) => (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user || req.user.role !== role) {
    return res.status(403).json({ success: false, message: `Access denied. This action requires ${role} role.` });
  }
  next();
};
