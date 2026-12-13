/**
 * Shared client fetch helper for JSON device API endpoints.
 * Ensures non-JSON responses (such as expired-session HTML redirects or proxy error pages)
 * surface clear, actionable error messages instead of cryptic syntax errors.
 */
export async function apiRequest<T>(
  url: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    credentials: "same-origin",
  });

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    if (res.status === 401 || res.status === 403 || res.status === 404 || res.redirected) {
      throw new Error(
        "Your session could not be verified or the server returned an invalid response. Please refresh the page and sign in again.",
      );
    }
    throw new Error(
      `Unexpected server response (HTTP ${res.status}). Please refresh the page and try again.`,
    );
  }

  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data?.error || `Request failed (HTTP ${res.status}).`);
  }

  return data;
}
