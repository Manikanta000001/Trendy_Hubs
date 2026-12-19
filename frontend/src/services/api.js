const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1").replace(/\/$/, "");
const REQUEST_TIMEOUT_MS = 15000;

let accessToken = null;
let refreshPromise = null;

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

export const setAccessToken = (token) => { accessToken = token || null; };
export const clearAccessToken = () => { accessToken = null; };

async function refreshAccessToken() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/auth/refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
    }).then(async (response) => {
      const body = await response.json().catch(() => ({}));
      if (!response.ok || !body.accessToken) throw new ApiError(body.message || "Session expired", response.status, body);
      accessToken = body.accessToken;
      return accessToken;
    }).finally(() => { refreshPromise = null; });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}, retry = true) {
  const { auth = false, ...requestOptions } = options;
  const headers = new Headers(requestOptions.headers || {});
  if (requestOptions.body && !(requestOptions.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (auth && accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, {
      ...requestOptions,
      headers,
      credentials: "include",
      signal: requestOptions.signal || controller.signal,
    });
  } catch (error) {
    if (controller.signal.aborted && !requestOptions.signal) {
      throw new ApiError("The server took too long to respond. Please try again.", 408, { cause: error });
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
  if (response.status === 401 && auth && retry && !path.includes("/auth/refresh")) {
    try {
      await refreshAccessToken();
      return apiRequest(path, options, false);
    } catch {
      clearAccessToken();
    }
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.message || "The request could not be completed.", response.status, data);
  return data;
}

export const api = {
  get: (path, auth = false) => apiRequest(path, { method: "GET", auth }),
  post: (path, body, auth = false) => apiRequest(path, { method: "POST", body: body instanceof FormData ? body : JSON.stringify(body), auth }),
  put: (path, body, auth = false) => apiRequest(path, { method: "PUT", body: body instanceof FormData ? body : JSON.stringify(body), auth }),
  patch: (path, body, auth = false) => apiRequest(path, { method: "PATCH", body: JSON.stringify(body), auth }),
  delete: (path, auth = false, body) => apiRequest(path, { method: "DELETE", auth, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }),
};

export const apiBaseUrl = API_BASE_URL;
