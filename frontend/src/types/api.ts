export interface ApiErrorDetail {
  field: string;
  message: string;
}

export interface ApiErrorResponse {
  status: "error";
  message: string;
  errors?: ApiErrorDetail[];
}

export interface ApiSuccessResponse<T> {
  status: "success";
  data: T;
  message?: string;
}

export interface ApiPagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface ApiListResponse<T> {
  status: "success";
  data: T[];
  pagination: ApiPagination;
}
