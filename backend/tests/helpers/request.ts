import request from "supertest";
import app from "../../src/app.js";

type HttpMethod = "get" | "post" | "patch" | "delete";

export function apiRequest(
  method: HttpMethod,
  path: string,
  cookie?: string
) {
  const client = request(app);

  const test =
    method === "get"
      ? client.get(path)
      : method === "post"
        ? client.post(path)
        : method === "patch"
          ? client.patch(path)
          : client.delete(path);

  test.set("Origin", "http://localhost:5173");

  if (cookie) {
    test.set("Cookie", cookie);
  }

  return test;
}