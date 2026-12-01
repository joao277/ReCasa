export function successResponse<T>(
  data: T,
  message?: string,
) {
  return {
    status: "success" as const,
    ...(message ? { message } : {}),
    data,
  };
}

export function errorResponse(
  message: string,
  errors?: Array<{
    field: string;
    message: string;
  }>,
) {
  return {
    status: "error" as const,
    message,
    ...(errors ? { errors } : {}),
  };
}
