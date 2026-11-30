// In development, Vite forwards /api to the backend. A deployed site can set VITE_API_URL.
export const API_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function send(url, options) {
  try {
    return await fetch(url, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error(
      "Cannot reach the LMS API. Check that the backend is running.",
    );
  }
}

export async function api(path, { token, body, method = "GET", signal } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof FormData))
    headers["Content-Type"] = "application/json";
  const response = await send(API_URL + "/api" + path, {
    method,
    headers,
    signal,
    body:
      body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(
      data.message ||
        (response.status >= 500
          ? "The LMS API is unavailable. Check that the backend is running."
          : "Something went wrong. Please try again."),
    );
    error.status = response.status;
    throw error;
  }
  return data.data || data;
}

export async function downloadFile(resourceId, token) {
  const response = await send(
    `${API_URL}/api/progress/resources/${resourceId}/file`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Could not open this file.");
  }
  return URL.createObjectURL(await response.blob());
}

async function readResponse(response) {
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || "The request failed.");
    error.status = response.status;
    throw error;
  }
  return data;
}

export async function login(email, password) {
  const response = await send(API_URL + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  return readResponse(response);
}

export async function registerLearner(name, email, password) {
  const response = await send(API_URL + "/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, email, password }),
  });
  return readResponse(response);
}
