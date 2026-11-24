
const API_BASE_URL = 'http://localhost:3000';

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

// User information returned by the backend
export interface AuthUser {
  id: number;
  name: string;
  email: string;
}

// Registration response
export interface RegisterResponse {
  id: number;
  name: string;
  email: string;
  createdAt: string;
}

// Login response
export interface LoginResponse {
  accessToken: string;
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
      message = errorData.message ?? message;
    } catch {
      // Keep the default error message if the response isn't JSON.
    }

    throw new Error(
      Array.isArray(message) ? message.join(', ') : String(message),
    );
  }

  return response.json() as Promise<T>;
}

// Register a new user
export function registerUser(
  registerData: RegisterPayload,
): Promise<RegisterResponse> {
  return request<RegisterResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(registerData),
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
