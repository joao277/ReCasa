import jwt from "jsonwebtoken";
import { config } from "../config/env.js";

export function generateToken(userId: string) {
  return jwt.sign(
    { sub: userId },
    config.JWT_SECRET,
    { expiresIn: config.JWT_EXPIRES_IN as jwt.SignOptions["expiresIn"] }
  );
}

export function verifyToken(token: string) {
  return jwt.verify(token, config.JWT_SECRET);
}