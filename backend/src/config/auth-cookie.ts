import type { CookieOptions } from "express";
import { config } from "./env.js";
import { durationToMilliseconds } from "../utils/duration.js";

const baseCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: config.COOKIE_SECURE ?? config.NODE_ENV === "production",
  sameSite: config.COOKIE_SAME_SITE,
  path: "/",
};

export const authCookieOptions: CookieOptions = {
  ...baseCookieOptions,
  maxAge: durationToMilliseconds(config.JWT_EXPIRES_IN),
};

export const clearAuthCookieOptions: CookieOptions = {
  ...baseCookieOptions,
};
