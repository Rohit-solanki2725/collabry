
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import {
  loginUser,
  type AuthUser,
} from '../Api/authApi';

import { apiRequest } from '../Api/apiClient';

// 1. Define what our authentication context will contain
interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

// 2. Create the context
const AuthContext = createContext<AuthContextType | undefined>(undefined);

// 3. Create the provider component
interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  // Retrieve previously saved authentication information
  const [token, setToken] = useState<string | null>(() => {
    return localStorage.getItem('collabry_access_token');
  });

  const [user, setUser] = useState<AuthUser | null>(() => {
    const savedUser = localStorage.getItem('collabry_user');

    if (!savedUser) {
      return null;
    }

    try {
      return JSON.parse(savedUser) as AuthUser;
    } catch {
      localStorage.removeItem('collabry_user');
      return null;
    }
  });

  // Clear authentication information from the frontend
  const clearAuthentication = () => {
    localStorage.removeItem('collabry_access_token');
    localStorage.removeItem('collabry_user');

    setToken(null);
    setUser(null);
  };

  // 4. Listen for expired or invalid refresh-token sessions
  useEffect(() => {
    const handleSessionExpired = () => {
      clearAuthentication();
    };

    window.addEventListener(
      'collabry:session-expired',
      handleSessionExpired,
    );

    return () => {
      window.removeEventListener(
        'collabry:session-expired',
        handleSessionExpired,
      );
    };
  }, []);

  // 5. Login function
  const login = async (email: string, password: string) => {
    const response = await loginUser({ email, password });

    localStorage.setItem(
      'collabry_access_token',
      response.access_token,
    );

    localStorage.setItem(
      'collabry_user',
      JSON.stringify(response.user),
    );

    setToken(response.access_token);
    setUser(response.user);
  };

  // 6. Logout function
  const logout = async () => {
    try {
      await apiRequest('/auth/logout', {
        method: 'POST',
      });
    } finally {
      clearAuthentication();
    }
  };

  // 7. Make authentication information available to child components
  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// 8. Custom hook to access authentication information
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      'useAuth must be used within an AuthProvider',
    );
  }

  return context;
}
