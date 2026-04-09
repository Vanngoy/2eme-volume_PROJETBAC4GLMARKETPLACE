import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api } from "../api/client";

const AuthContext = createContext(null);

const STORAGE_USER = "user";
const STORAGE_ACCESS = "access";
const STORAGE_REFRESH = "refresh";

function parseStoredUser() {
  try {
    const raw = localStorage.getItem(STORAGE_USER);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/** Route d’accueil selon rôle / statut (aligné backend). */
export function getPostAuthPath(user) {
  if (!user) return "/login";
  const roles = user.roles ?? [];
  const profile = user.profile ?? {};
  if (profile.is_blocked) return "/blocked";
  if (user.is_superuser || roles.includes("admin")) return "/admin/dashboard";
  if (profile.prestataire_pending) return "/waiting-approval";
  if (roles.includes("prestataire")) return "/prestataire/dashboard";
  if (roles.includes("client")) return "/client/dashboard";
  return "/client/dashboard";
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => parseStoredUser());
  const [loading, setLoading] = useState(false);
  const [booting, setBooting] = useState(
    () => !!localStorage.getItem(STORAGE_ACCESS),
  );
  const [error, setError] = useState(null);

  const persistSession = useCallback((payload) => {
    const u = payload.user;
    if (payload.access) localStorage.setItem(STORAGE_ACCESS, payload.access);
    if (payload.refresh) localStorage.setItem(STORAGE_REFRESH, payload.refresh);
    if (u) localStorage.setItem(STORAGE_USER, JSON.stringify(u));
    setUser(u ?? null);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(STORAGE_ACCESS);
    localStorage.removeItem(STORAGE_REFRESH);
    localStorage.removeItem(STORAGE_USER);
    setUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await api.get("/api/profile/");
    const rawRoles = data.roles ?? [];
    const roles = rawRoles.map((r) => (typeof r === "string" ? r : r.slug));
    const merged = {
      id: data.user_id,
      email: data.email,
      is_superuser: data.is_superuser,
      roles,
      profile: {
        is_blocked: data.is_blocked,
        is_verified: data.is_verified,
        is_phone_verified: data.is_phone_verified,
        prestataire_type: data.prestataire_type,
        otp_required: data.otp_required,
        prestataire_pending: data.prestataire_pending,
      },
    };
    localStorage.setItem(STORAGE_USER, JSON.stringify(merged));
    setUser(merged);
    return merged;
  }, []);

  useEffect(() => {
    const onBlocked = () => {
      clearSession();
      setError("Votre compte a été bloqué.");
      window.location.replace("/blocked");
    };
    const onExpired = () => {
      clearSession();
    };
    window.addEventListener("auth:blocked", onBlocked);
    window.addEventListener("auth:session-expired", onExpired);
    return () => {
      window.removeEventListener("auth:blocked", onBlocked);
      window.removeEventListener("auth:session-expired", onExpired);
    };
  }, [clearSession]);

  useEffect(() => {
    const token = localStorage.getItem(STORAGE_ACCESS);
    if (!token) {
      setBooting(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        await refreshProfile();
      } catch {
        if (!cancelled) clearSession();
      } finally {
        if (!cancelled) setBooting(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // bootstrap session une seule fois au chargement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(
    async (email, password) => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.post("/api/auth/login/", { email, password });
        persistSession(data);
        return data;
      } catch (e) {
        const msg =
          e.response?.data?.detail ??
          e.response?.data?.non_field_errors?.[0] ??
          "Connexion impossible.";
        setError(typeof msg === "string" ? msg : "Connexion impossible.");
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [persistSession],
  );

  const register = useCallback(
    async (body) => {
      setLoading(true);
      setError(null);
      try {
        // Laisser le navigateur/axios définir automatiquement le boundary multipart.
        const config = body instanceof FormData ? {} : undefined;
        const { data } = await api.post("/api/auth/register/", body, config);
        persistSession(data);
        return data;
      } catch (e) {
        const d = e.response?.data;
        const msg =
          (typeof d === "object" &&
            (d.email?.[0] ||
              d.password?.[0] ||
              d.role_slugs?.[0] ||
              d.prestataire_type?.[0] ||
              d.identity_document?.[0] ||
              d.rccm_document?.[0] ||
              d.detail)) ||
          d?.detail ||
          "Inscription impossible.";
        setError(typeof msg === "string" ? msg : "Inscription impossible.");
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [persistSession],
  );

  const socialLogin = useCallback(
    async (body) => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.post("/api/auth/social-login/", body);
        persistSession(data);
        return data;
      } catch (e) {
        const msg = e.response?.data?.detail || "Connexion sociale impossible.";
        setError(typeof msg === "string" ? msg : "Connexion sociale impossible.");
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [persistSession],
  );

  const logout = useCallback(async () => {
    const refresh = localStorage.getItem(STORAGE_REFRESH);
    try {
      if (refresh) {
        await api.post("/api/auth/logout/", { refresh });
      }
    } catch {
      /* on force la déconnexion locale même si le refresh est expiré */
    }
    clearSession();
    setError(null);
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      accessToken: localStorage.getItem(STORAGE_ACCESS),
      refreshToken: localStorage.getItem(STORAGE_REFRESH),
      loading,
      booting,
      error,
      setError,
      login,
      register,
      socialLogin,
      logout,
      refreshProfile,
      isAuthenticated: !!user && !!localStorage.getItem(STORAGE_ACCESS),
    }),
    [user, loading, booting, error, login, register, socialLogin, logout, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans AuthProvider");
  return ctx;
}
