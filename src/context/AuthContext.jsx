import { useEffect, useState } from "react";
import { api, login as loginRequest } from "../services/api";
import { AuthContext } from "./auth";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem("edulearn_token"),
  );
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(
    () => !!localStorage.getItem("edulearn_token"),
  );

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    api("/profiles/me", { token, signal: controller.signal })
      .then((result) => setUser(result.user))
      .catch((problem) => {
        if (problem.name === "AbortError") return;
        if (problem.status === 401 || problem.status === 403) {
          localStorage.removeItem("edulearn_token");
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [token]);

  async function login(email, password) {
    const result = await loginRequest(email, password);
    localStorage.setItem("edulearn_token", result.token);
    setUser(result.data.user);
    setToken(result.token);
    return result.data.user;
  }

  function logout() {
    localStorage.removeItem("edulearn_token");
    setToken(null);
    setUser(null);
    setLoading(false);
  }

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, isAuthenticated: !!user }}
    >
      {children}
    </AuthContext.Provider>
  );
}
