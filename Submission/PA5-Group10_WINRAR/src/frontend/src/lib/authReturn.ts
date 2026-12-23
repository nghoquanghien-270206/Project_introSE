const AUTH_PATHS = new Set(["/sign-in", "/register", "/verify", "/forgot-password", "/reset-password"]);

export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || /[\\\u0000-\u0020]/.test(value)) return "/";
  try {
    const url = new URL(value, "https://tutorbridge.local");
    if (url.origin !== "https://tutorbridge.local" || AUTH_PATHS.has(url.pathname.replace(/\/+$/, "") || "/")) return "/";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/";
  }
}

export function authDestination(path: "/sign-in" | "/register" | "/verify", next: string) {
  return path + "?next=" + encodeURIComponent(safeReturnPath(next));
}
