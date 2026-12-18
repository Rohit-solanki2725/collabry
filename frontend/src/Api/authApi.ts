
const API_BASE_URL = 'http://localhost:8000';

// Data required for user registration
export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

// Data required for user login
export interface LoginPayload {
  email: string;
  password: string;
}

// User information returned by FastAPI
export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

// Registration response from FastAPI
export interface RegisterResponse {
  id: number;
  name: string;
  email: string;
}

// Login response from FastAPI
export interface LoginResponse {
  access_token: string;
  user: AuthUser;
}

// Common request handler
async function request<T>(
  endpoint: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;

    try {
      const errorData = await response.json();

      const detail = errorData.detail ?? errorData.message;

      if (Array.isArray(detail)) {
        message = detail
          .map((error) => error.msg ?? String(error))
          .join(', ');
      } else if (detail) {
        message = String(detail);
      }
    } catch {
      // Keep the default error message if the response isn't JSON.
    }

    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

// Register a new user
export function registerUser(
  registerData: RegisterPayload,
): Promise<RegisterResponse> {
  const { confirmPassword, ...userData } = registerData;

  return request<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(userData),
  });
}

// Login an existing user
export function loginUser(
  loginData: LoginPayload,
): Promise<LoginResponse> {
  return request<LoginResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(loginData),
  });
}
