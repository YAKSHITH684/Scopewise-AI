export class ApiClientError extends Error {
  constructor(message, status = 500, code = "API_ERROR") {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
  }
}

export function getApiBaseUrl() {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (configured) {
    return configured.replace(/\/+$/, "");
  }
  if (process.env.NODE_ENV !== "production") {
    return "http://localhost:8000";
  }
  throw new ApiClientError(
    "NEXT_PUBLIC_API_BASE_URL is not configured for production.",
    500,
    "MISSING_API_BASE_URL"
  );
}

export async function requestJson(path, init) {
  const baseUrl = getApiBaseUrl();
  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiClientError(
      "Unable to reach the ScopeWise AI backend service. Please verify the backend is running and NEXT_PUBLIC_API_BASE_URL is reachable.",
      0,
      "NETWORK_ERROR"
    );
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const errorObj = data?.error;
    const message =
      (typeof errorObj?.message === "string" && errorObj.message) ||
      (typeof data?.detail === "string" && data.detail) ||
      `Request failed with status ${response.status}`;
    const code = (typeof errorObj?.code === "string" && errorObj.code) || "HTTP_ERROR";
    throw new ApiClientError(message, response.status, code);
  }

  return data;
}

export async function checkHealth() {
  return requestJson("/health", { method: "GET" });
}

export async function analyzeProjectRequest(payload) {
  return requestJson("/analyze", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function reanalyzeWithClientAnswer(payload) {
  return requestJson("/answer", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function regenerateQuestions(payload) {
  return requestJson("/questions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
