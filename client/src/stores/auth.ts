import { useState, useEffect } from "react";

interface User {
  id: number;
  login: string;
  name: string;
  avatar_url: string;
}

interface AuthState {
  user: User | null;
  loading: boolean;
}

export function useAuth(): AuthState & {
  login: () => void;
  logout: () => Promise<void>;
} {
  const [state, setState] = useState<AuthState>({
    user: null,
    loading: true,
  });

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const response = await fetch("/api/auth/me");
      if (response.ok) {
        const { user } = await response.json();
        setState({ user, loading: false });
      } else {
        setState({ user: null, loading: false });
      }
    } catch (error) {
      console.error("Auth check failed:", error);
      setState({ user: null, loading: false });
    }
  }

  function login() {
    window.statsSDK?.report("github_login");
    window.location.href = "/api/auth/github";
  }

  async function logout() {
    window.statsSDK?.report("github_logout");
    try {
      await fetch("/api/auth/logout");
      setState({ user: null, loading: false });
      window.location.href = "/";
    } catch (error) {
      console.error("Logout failed:", error);
    }
  }

  return {
    ...state,
    login,
    logout,
  };
}
