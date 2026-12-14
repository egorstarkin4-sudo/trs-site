import { TRS_CONFIG } from "./config.js";

const SESSION_KEY = "trs_portal_session_v1";

export function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || !s.access_token) return null;
    return s;
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: session.expires_at || (Math.floor(Date.now() / 1000) + (session.expires_in || 3600)),
  }));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

async function refreshAccessToken(refreshToken) {
  const res = await fetch(`${TRS_CONFIG.supabaseUrl}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: TRS_CONFIG.supabaseAnonKey,
    },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) {
    clearSession();
    return null;
  }
  const data = await res.json();
  saveSession(data);
  return data.access_token;
}

export async function getValidToken() {
  const s = getSession();
  if (!s) return null;
  const now = Math.floor(Date.now() / 1000);
  if (s.expires_at && s.expires_at - now < 60 && s.refresh_token) {
    return await refreshAccessToken(s.refresh_token);
  }
  return s.access_token;
}

export async function signInWithPassword(email, password) {
  const res = await fetch(`${TRS_CONFIG.supabaseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: TRS_CONFIG.supabaseAnonKey,
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.msg || "Неверный email или пароль");
  }
  saveSession(data);
  return data;
}

export async function callEdge(slug, { method = "POST", body = null, auth = true } = {}) {
  const headers = {
    apikey: TRS_CONFIG.supabaseAnonKey,
  };
  if (body !== null) {
    headers["Content-Type"] = "application/json";
  }
  if (auth) {
    const token = await getValidToken();
    if (!token) {
      return { status: 401, data: { ok: false, error: "unauthorized" } };
    }
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${TRS_CONFIG.supabaseUrl}/functions/v1/${slug}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

export function formatDate(iso) {
  if (!iso) return "Навсегда";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function formatTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}
