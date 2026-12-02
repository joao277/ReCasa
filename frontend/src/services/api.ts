import type { ApiErrorDetail } from "../types/api";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:3000/api"
).replace(/\/+$/, "");

interface ApiRequestOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
}

export class ApiError extends Error {
  statusCode: number;
  errors?: ApiErrorDetail[];

  constructor(
    message: string,
    statusCode: number,
    errors?: ApiErrorDetail[]
  ) {
    super(message);

    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const url = `${API_URL}${path.startsWith("/") ? path : `/${path}`}`;

  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  let body: BodyInit | undefined;

  if (options.body !== undefined) {
    if (options.body instanceof FormData) {
      body = options.body;
    } else {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    }
  }

  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      headers,
      body,
      credentials: "include",
    });
  } catch {
    throw new Error(
      "Não foi possível conectar ao servidor. Verifique se a API está funcionando."
    );
  }

  if (response.status === 204) {
    return null as T;
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      payload?.message || "Ocorreu um erro na requisição.",
      response.status,
      payload?.errors
    );
  }

  return payload as T;
}

export const api = {
  get<T>(path: string) {
    return apiRequest<T>(path, {
      method: "GET",
    });
  },

  post<T>(path: string, body?: unknown) {
    return apiRequest<T>(path, {
      method: "POST",
      body,
    });
  },

  patch<T>(path: string, body?: unknown) {
    return apiRequest<T>(path, {
      method: "PATCH",
      body,
    });
  },

  delete<T>(path: string) {
    return apiRequest<T>(path, {
      method: "DELETE",
    });
  },
};
