import { requestJson } from "@/lib/api";

const TOKEN_KEY = "scopewise_auth_token";
const USER_KEY = "scopewise_auth_user";
export const AUTH_CHANGE_EVENT = "scopewise-auth-changed";

export function getStoredToken() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveAuthSession(auth) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, auth.access_token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(auth.user));
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export function clearAuthSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(AUTH_CHANGE_EVENT));
}

export async function signUp(payload) {
  const res = await requestJson("/auth/signup", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  saveAuthSession(res);
  return res;
}

export async function login(payload) {
  const res = await requestJson("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  saveAuthSession(res);
  return res;
}

export async function forgotPassword(email) {
  return requestJson("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(payload) {
  return requestJson("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function fetchCurrentUser(token) {
  return requestJson("/auth/me", {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function changePassword(token, payload) {
  return requestJson("/auth/change-password", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });
}

export async function logout() {
  clearAuthSession();
  try {
    await requestJson("/auth/logout", { method: "POST" });
  } catch {
    // Client token is already cleared locally
  }
}
