import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { authApi } from "../api/endpoints";
import { getErrorMessage, getToken, setTokens, clearTokens } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [inactiveInfo, setInactiveInfo] = useState(null);

  const loadMe = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data.data);
    } catch {
      clearTokens();
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMe();
  }, [loadMe]);

  const login = async (email, password) => {
    setInactiveInfo(null);
    try {
      const { data } = await authApi.login({ email, password });
      setTokens(data.data.accessToken, data.data.refreshToken);
      setUser(data.data.user);
      return { success: true, user: data.data.user };
    } catch (error) {
      const details = error?.response?.data?.details;
      if (error?.response?.data?.message === "ACCOUNT_INACTIVE" && details) {
        setInactiveInfo(details);
        return { success: false, inactive: true, details };
      }
      return { success: false, message: getErrorMessage(error) };
    }
  };

  const register = async (payload) => {
    try {
      const { data } = await authApi.register(payload);
      setTokens(data.data.accessToken, data.data.refreshToken);
      setUser(data.data.user);
      return { success: true };
    } catch (error) {
      return { success: false, message: getErrorMessage(error) };
    }
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore
    }
    clearTokens();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, loading, login, register, logout, inactiveInfo, setInactiveInfo }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
