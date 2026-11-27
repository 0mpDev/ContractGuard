import axios, { AxiosError } from "axios";
import { clearSession, getToken } from "@/lib/auth";

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000",
});

// Attach the login token to every request
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// If the server says our session is no longer valid, sign out and go to the login page
api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const url = error.config?.url ?? "";
    const isAuthCall = url.startsWith("/auth/");

    if (error.response?.status === 401 && !isAuthCall && typeof window !== "undefined") {
      clearSession();
      if (window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    }

    return Promise.reject(error);
  },
);

/** Turn an API error into a short message people can read. */
export function errorMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const axiosError = error as AxiosError<{ detail?: string | { msg?: string }[] }>;

  if (!axiosError.response) {
    return "Cannot reach the server. Please check your connection and try again.";
  }

  const detail = axiosError.response.data?.detail;

  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;

  return fallback;
}

export default api;
