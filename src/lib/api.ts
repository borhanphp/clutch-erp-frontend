const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";

export const TOKEN_KEY = "clutch.token";
export const COMPANY_KEY = "clutch.company";
export const BRANCH_KEY = "clutch.branch";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public errors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** First validation message for a field, if any. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }
}

type Query = Record<string, string | number | boolean | null | undefined>;

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Skip the company/branch scope headers (organization-level endpoints ignore them anyway). */
  unscoped?: boolean;
}

function readStorage(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  return readStorage(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) window.localStorage.setItem(TOKEN_KEY, token);
  else window.localStorage.removeItem(TOKEN_KEY);
}

function buildUrl(path: string, query?: Query): string {
  const url = new URL(`${API_URL}/${path.replace(/^\//, "")}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === "") continue;
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

/**
 * The scope the session has resolved, set while it renders. Queries can start before
 * the session's effects persist a first-visit default to storage, so requests prefer
 * this over storage to always match what the switcher shows.
 */
let activeTenant: { company: number; branch: number | null } | null = null;

export function setActiveTenant(company: number | null, branch: number | null): void {
  activeTenant = company === null ? null : { company, branch };
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  if (!options.unscoped) {
    const company = activeTenant ? String(activeTenant.company) : readStorage(COMPANY_KEY);
    const branch = activeTenant ? (activeTenant.branch === null ? null : String(activeTenant.branch)) : readStorage(BRANCH_KEY);
    if (company) headers["X-Company-Id"] = company;
    if (branch) headers["X-Branch-Id"] = branch;
  }

  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    // The browser sets the multipart boundary itself.
    body = options.body;
  } else if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method: options.method ?? (body ? "POST" : "GET"),
      headers,
      body,
    });
  } catch {
    throw new ApiError("Cannot reach the server. Check that the API is running.", 0);
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && token) {
      setToken(null);
      if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full reload clears all client state, including routes kept alive by Activity
        window.location.href = "/login";
      }
    }
    const message =
      (payload && (Object.values(payload.errors ?? {})[0] as string[] | undefined)?.[0]) ||
      payload?.message ||
      `Request failed (${response.status})`;
    throw new ApiError(message, response.status, payload?.errors ?? {});
  }

  return payload as T;
}

export const http = {
  get: <T>(path: string, query?: Query) => api<T>(path, { query }),
  post: <T>(path: string, body?: unknown) => api<T>(path, { method: "POST", body: body ?? {} }),
  put: <T>(path: string, body?: unknown) => api<T>(path, { method: "PUT", body: body ?? {} }),
  delete: <T>(path: string) => api<T>(path, { method: "DELETE" }),
  /** POST a multipart form, e.g. a file upload. */
  upload: <T>(path: string, form: FormData) => api<T>(path, { method: "POST", body: form }),
};
