"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useSyncExternalStore } from "react";

export type Role = "analyst" | "manager";

export type AuthUser = {
  id: number;
  email: string;
  name: string;
  role: Role;
};

export type Session = {
  token: string;
  user: AuthUser;
};

const STORAGE_KEY = "contractguard_session";
const CHANGE_EVENT = "contractguard-auth-change";

// ---- storage helpers (token lives in localStorage; the server is the real gatekeeper) ----

export function saveSession(session: Session) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function getToken(): string | null {
  return parseSession(readRaw())?.token ?? null;
}

function readRaw(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseSession(raw: string | null | undefined): Session | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Session;
    if (parsed?.token && parsed?.user?.email && (parsed.user.role === "analyst" || parsed.user.role === "manager")) {
      return parsed;
    }
  } catch {
    /* fall through */
  }
  return null;
}

export function homePathFor(role: Role) {
  return role === "manager" ? "/manager/dashboard" : "/analyst/dashboard";
}

// ---- React hooks ----

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

/** Current session. `undefined` = still reading storage (first render), `null` = signed out. */
export function useSession(): Session | null | undefined {
  const raw = useSyncExternalStore<string | null | undefined>(subscribe, readRaw, () => undefined);
  return useMemo(() => (raw === undefined ? undefined : parseSession(raw)), [raw]);
}

/**
 * Route guard for pages. Sends signed-out visitors to /login and people with the
 * wrong role to their own dashboard. Returns the user once it's safe to render.
 */
export function useRequireAuth(requiredRole?: Role): AuthUser | null {
  const router = useRouter();
  const session = useSession();

  const user = session?.user ?? null;
  const wrongRole = !!user && !!requiredRole && user.role !== requiredRole;

  useEffect(() => {
    if (session === undefined) return;
    if (session === null) {
      router.replace("/login");
    } else if (wrongRole) {
      router.replace(homePathFor(session.user.role));
    }
  }, [session, wrongRole, router]);

  return user && !wrongRole ? user : null;
}
