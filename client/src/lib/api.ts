const DEFAULT_API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// localStorage keys keep their original names so existing sessions survive the rename.
const AUTH_KEY = "entropy-auth";
const ORG_KEY = "entropy-org-id";

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type Domain = {
  id: string;
  project_id: string;
  organization_id: string;
  hostname: string;
  verification_status: "pending" | "verified" | "failed";
  verification_method: "dns_txt" | "http_file";
  verification_token: string;
  verified_at: string | null;
  created_at: string;
};

export type VerificationInstructions = {
  domain_id: string;
  method: "dns_txt" | "http_file";
  dns_txt_record_name: string | null;
  dns_txt_record_value: string | null;
  http_file_url: string | null;
  http_file_content: string | null;
};

export type ScanJob = {
  id: string;
  project_id: string;
  organization_id: string;
  domain_id: string;
  status: "pending" | "queued" | "running" | "completed" | "failed" | "cancelled";
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  scan_type: string;
};

export type ScanResult = {
  id: string;
  scan_job_id: string;
  summary: Record<string, unknown>;
  severity_counts: Record<string, number>;
  created_at: string;
};

export class ApiError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function getApiBaseUrl() {
  return DEFAULT_API_URL.replace(/\/$/, "");
}

/* ---------- local session ---------- */

function getStoredAuth(): AuthTokens | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthTokens) : null;
  } catch {
    return null;
  }
}

export function saveAuth(tokens: AuthTokens) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTH_KEY, JSON.stringify(tokens));
}

export function clearAuth() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_KEY);
}

export function getAuthToken() {
  return getStoredAuth()?.accessToken ?? null;
}

export function getActiveOrgId() {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(ORG_KEY);
}

export function setActiveOrgId(orgId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ORG_KEY, orgId);
}

/* ---------- transport ---------- */

type ErrorBody = {
  error?: { code?: string; message?: string };
  detail?: string | Array<{ msg?: string }>;
};

type RequestOptions = {
  auth?: boolean;
  orgId?: string;
};

let refreshing: Promise<boolean> | null = null;

/** Swaps the refresh token for a new pair. One call at a time, shared by everyone waiting. */
function refreshTokens(): Promise<boolean> {
  if (refreshing) return refreshing;
  const stored = getStoredAuth();
  if (!stored?.refreshToken) return Promise.resolve(false);

  refreshing = (async () => {
    try {
      const response = await fetch(`${getApiBaseUrl()}/api/v1/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: stored.refreshToken }),
      });
      if (!response.ok) return false;
      const body = (await response.json()) as { access_token: string; refresh_token: string };
      saveAuth({ accessToken: body.access_token, refreshToken: body.refresh_token });
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function send(path: string, init: RequestInit, options: RequestOptions): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  if (options.orgId) headers.set("X-Organization-ID", options.orgId);
  if (options.auth !== false) {
    const token = getAuthToken();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }
  try {
    return await fetch(`${getApiBaseUrl()}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(
      `Can't reach the Antropy server at ${getApiBaseUrl()}. Check that the backend is running.`,
      0,
      "offline",
    );
  }
}

async function request<T>(path: string, init: RequestInit = {}, options: RequestOptions = {}): Promise<T> {
  let response = await send(path, init, options);

  if (response.status === 401 && options.auth !== false && getStoredAuth()?.refreshToken) {
    if (await refreshTokens()) {
      response = await send(path, init, options);
    } else {
      clearAuth();
      throw new ApiError("Your session expired. Please sign in again.", 401, "session_expired");
    }
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ErrorBody | null;
    let message = body?.error?.message;
    if (!message && Array.isArray(body?.detail)) message = body?.detail[0]?.msg;
    if (!message && typeof body?.detail === "string") message = body.detail;
    throw new ApiError(
      message ?? "Something went wrong. Please try again.",
      response.status,
      body?.error?.code ?? "request_failed",
    );
  }

  if (response.status === 204) return null as T;
  return response.json() as Promise<T>;
}

function post<T>(path: string, body: unknown, options: RequestOptions = {}) {
  return request<T>(path, { method: "POST", body: JSON.stringify(body ?? {}) }, options);
}

/* ---------- auth ---------- */

export async function login(email: string, password: string) {
  return post<{ access_token: string; refresh_token: string; token_type: string }>(
    "/api/v1/auth/login",
    { email, password },
    { auth: false },
  );
}

export async function register(email: string, password: string, fullName?: string) {
  return post<{ id: string; email: string; full_name: string | null; is_active: boolean }>(
    "/api/v1/auth/register",
    { email, password, full_name: fullName ?? null },
    { auth: false },
  );
}

export async function getMe() {
  return request<{ id: string; email: string; full_name: string | null; is_active: boolean }>("/api/v1/users/me");
}

/* ---------- workspace, project, domain ---------- */

type Organization = { id: string; name: string; slug: string; created_at: string };
type Project = { id: string; organization_id: string; name: string; description: string | null };

export async function getOrganizations() {
  return request<Organization[]>("/api/v1/organizations");
}

/** Finds the user's workspace, creating it on first use. */
export async function ensureOrganization(): Promise<Organization> {
  const orgs = await getOrganizations();
  const remembered = getActiveOrgId();
  const found = orgs.find((o) => o.id === remembered) ?? orgs[0];
  if (found) {
    setActiveOrgId(found.id);
    return found;
  }
  const me = await getMe();
  const created = await post<Organization>("/api/v1/organizations", {
    name: "My workspace",
    slug: `ws-${me.id.replace(/-/g, "").slice(0, 12)}`,
  });
  setActiveOrgId(created.id);
  return created;
}

export async function ensureProject(orgId: string, name: string): Promise<Project> {
  const projects = await request<Project[]>("/api/v1/projects", {}, { orgId });
  const found = projects.find((p) => p.name === name);
  if (found) return found;
  return post<Project>("/api/v1/projects", { name, description: `Scans for ${name}` }, { orgId });
}

export async function findDomain(projectId: string, orgId: string, hostname: string): Promise<Domain | null> {
  const domains = await request<Domain[]>(`/api/v1/projects/${projectId}/domains`, {}, { orgId });
  return domains.find((d) => d.hostname === hostname) ?? null;
}

export async function createDomain(
  projectId: string,
  orgId: string,
  hostname: string,
  method: Domain["verification_method"],
) {
  return post<Domain>(
    `/api/v1/projects/${projectId}/domains`,
    { hostname, verification_method: method },
    { orgId },
  );
}

export async function getDomain(domainId: string, orgId: string) {
  return request<Domain>(`/api/v1/domains/${domainId}`, {}, { orgId });
}

export async function initiateVerification(domainId: string, orgId: string) {
  return post<VerificationInstructions>(`/api/v1/domains/${domainId}/verify/initiate`, {}, { orgId });
}

export async function checkVerification(domainId: string, orgId: string) {
  return post<Domain>(`/api/v1/domains/${domainId}/verify/check`, {}, { orgId });
}

/* ---------- scans ---------- */

export async function createScanJob(projectId: string, domainId: string, orgId: string) {
  return post<ScanJob>(
    `/api/v1/projects/${projectId}/scan-jobs`,
    { domain_id: domainId, scan_type: "default" },
    { orgId },
  );
}

export async function getScanJob(scanJobId: string, orgId: string) {
  return request<ScanJob>(`/api/v1/scan-jobs/${scanJobId}`, {}, { orgId });
}

export async function listScanJobs(orgId: string) {
  return request<ScanJob[]>("/api/v1/scan-jobs", {}, { orgId });
}

export async function getScanResults(scanJobId: string, orgId: string) {
  return request<ScanResult[]>(`/api/v1/scan-jobs/${scanJobId}/results`, {}, { orgId });
}
