import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getUser, clearAuth, getToken } from "@/lib/auth";
import type { SessionUser } from "@/lib/types";
import { API_URL } from "@/lib/config";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<string | null>;
  logout: () => Promise<void>;
  apiUrl: string;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getUser().then(setUser).finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string): Promise<string | null> {
    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) return data.error ?? "Login failed";

      const { saveAuth } = await import("@/lib/auth");
      await saveAuth(data.token, data.user);
      setUser(data.user);
      return null;
    } catch {
      return `Cannot reach API at ${API_URL}. Is the web server running? (npm run dev:web)`;
    }
  }

  async function logout() {
    await clearAuth();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, apiUrl: API_URL }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export async function authenticatedFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  return fetch(`${API_URL}${path}`, { ...options, headers });
}
