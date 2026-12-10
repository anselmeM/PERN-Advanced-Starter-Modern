import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { get, post } from "lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const data = await get("/api/auth/me");
      setUser(data.user);
      setSubscription(data.subscription || null);
      return data.user;
    } catch {
      setUser(null);
      setSubscription(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    const data = await post("/api/auth/login", { email, password });
    setUser(data.user);
    setSubscription(data.subscription || null);
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await post("/api/auth/register", { name, email, password });
    setUser(data.user);
    setSubscription(data.subscription || null);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await post("/api/auth/logout", {});
    } finally {
      setUser(null);
      setSubscription(null);
    }
  }, []);

  const value = useMemo(
    () => ({ user, subscription, loading, login, register, logout, refresh }),
    [user, subscription, loading, login, register, logout, refresh]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
