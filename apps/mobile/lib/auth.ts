import AsyncStorage from "@react-native-async-storage/async-storage";
import type { SessionUser } from "./types";

const TOKEN_KEY = "pharos_token";
const USER_KEY = "pharos_user";

export async function saveAuth(token: string, user: SessionUser) {
  await AsyncStorage.multiSet([
    [TOKEN_KEY, token],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function getToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function getUser(): Promise<SessionUser | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function clearAuth() {
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

export async function apiFetch(path: string, options: RequestInit = {}) {
  const token = await getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${process.env.EXPO_PUBLIC_API_URL ?? ""}${path}`.replace(
    /^\/\//,
    "/"
  ), { ...options, headers });

  return res;
}
