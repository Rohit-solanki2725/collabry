
const API_BASE_URL = 'http://localhost:8000';

let refreshPromise: Promise<string | null> | null = null;

// Safely read a response body.
// Supports JSON, plain text and empty responses.
async function parseResponseBody(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text.trim()) {
    return undefined;
  }

  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// Request a new access token using the HttpOnly refresh-token cookie.
async function refreshAccessToken(): Promise<string | null> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });

    if (!response.ok) {
      return null;
    }

    const data: { access_token: string } = await response.json();

    if (!data.access_token) {
      return null;
    }

    localStorage.setItem('collabry_access_token', data.access_token);

    return data.access_token;
  } catch {
    return null;
  }
}

// Ensure simultaneous expired requests share one refresh operation.
function getFreshAccessToken(): Promise<string | null> {
  if (!refreshPromise) {
    refreshPromise = refreshAccessToken().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

// Send an API request with the current access token.
async function sendRequest(
  endpoint: string,
  options: RequestInit,
  token: string | null,
): Promise<Response> {
  const headers = new Headers(options.headers);

  headers.set('Content-Type', 'application/json');

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  } else {
    headers.delete('Authorization');
  }

  return fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers,
  });
}

// Extract a readable error message from FastAPI responses.
function getErrorMessage(errorData: unknown, statusCode: number): string {
  let message = `Request failed with status ${statusCode}`;

  if (!errorData || typeof errorData !== 'object') {
    if (typeof errorData === 'string' && errorData.trim()) {
      return errorData;
    }

    return message;
  }

  const data = errorData as {
    detail?: unknown;
    message?: unknown;
  };

  const apiMessage = data.detail ?? data.message;

  if (Array.isArray(apiMessage)) {
    return apiMessage
      .map((error) => {
        if (error && typeof error === 'object' && 'msg' in error) {
          return String(error.msg);
        }

        return String(error);
      })
      .join(', ');
  }

  if (apiMessage) {
    return String(apiMessage);
  }

  return message;
}

// Send an API request with authentication and automatic token refresh.
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  let token = localStorage.getItem('collabry_access_token');

  let response = await sendRequest(endpoint, options, token);

  // Do not attempt refresh recursively for authentication endpoints.
  const isAuthEndpoint = endpoint.startsWith('/auth/');

  if (response.status === 401 && !isAuthEndpoint) {
    token = await getFreshAccessToken();

    if (token) {
      // Retry the original request with the new access token.
      response = await sendRequest(endpoint, options, token);
    } else {
      // Notify AuthContext that the session has expired.
      window.dispatchEvent(
        new Event('collabry:session-expired'),
      );
    }
  }

  // Handle API errors.
  if (!response.ok) {
    const errorData = await parseResponseBody(response);

    throw new Error(
      getErrorMessage(errorData, response.status),
    );
  }

  // Handle successful empty responses, such as DELETE or HTTP 204.
  const responseData = await parseResponseBody(response);

  return responseData as T;
}
