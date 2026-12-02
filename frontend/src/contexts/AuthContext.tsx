import { useEffect, useState, type ReactNode } from "react";
import { AuthContext, type User } from "./AuthContext.types";
import { api } from "../services/api";
import type { ApiSuccessResponse } from "../types/api";

interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadSession() {
      try {
        const response = await api.get<ApiSuccessResponse<User>>("/auth/me");

        if (active) {
          setUser(response.data);
        }
      } catch {
        if (active) {
          setUser(null);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadSession();

    return () => {
      active = false;
    };
  }, []);

  async function login(email: string, password: string) {
    const response = await api.post<ApiSuccessResponse<User>>(
      "/auth/login",
      {
        email,
        password,
      }
    );

    setUser(response.data);
  }

  async function logout() {
    try {
      await api.post<ApiSuccessResponse<null>>("/auth/logout");
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}