import { generateToken } from "../../src/utils/jwt.js";

export function createAuthCookie(userId: string) {
  const token = generateToken(userId);

  return `recasa_token=${token}`;
}