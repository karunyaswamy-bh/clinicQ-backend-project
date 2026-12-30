import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { setUnauthorizedHandler, TOKEN_STORAGE_KEY } from '../lib/api';

const USER_STORAGE_KEY = 'clinicq_user';
const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_STORAGE_KEY));
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)));

  const clearAuth = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clearAuth);
    return () => setUnauthorizedHandler(null);
  }, [clearAuth]);

  useEffect(() => {
    let active = true;
    async function hydrate() {
      const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
      if (!storedToken) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await api.get('/auth/me');
        const me = res.data.user || res.data.data || {};
        const cached = readStoredUser() || {};
        const merged = {
          id: cached.id ?? Number(me.sub) ?? me.sub,
          name: cached.name || '',
          email: cached.email || '',
          role: me.role || cached.role || 'patient',
        };
        localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(merged));
        if (active) {
          setUser(merged);
          setToken(storedToken);
        }
      } catch {
        if (active) clearAuth();
      } finally {
        if (active) setLoading(false);
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [clearAuth]);

  const login = useCallback(async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const nextToken = res.data.token || res.data.data?.token;
    const loginUser = res.data.user || res.data.data?.user || {};
    if (!nextToken) {
      throw new Error('Invalid login response from server');
    }
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);

    let me = {};
    try {
      const meRes = await api.get('/auth/me');
      me = meRes.data.user || meRes.data.data || {};
    } catch {
      me = {};
    }

    const mergedUser = {
      id: loginUser.id ?? (me.sub ? Number(me.sub) : undefined),
      name: loginUser.name || '',
      email: loginUser.email || email,
      role: loginUser.role || me.role || 'patient',
    };
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(mergedUser));
    setToken(nextToken);
    setUser(mergedUser);
    return mergedUser;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await api.post('/auth/register', payload);
    return res.data.user || res.data.data || res.data;
  }, []);

  const logout = useCallback(() => {
    clearAuth();
  }, [clearAuth]);

  return (
    <AuthContext.Provider value={{ user, token, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
