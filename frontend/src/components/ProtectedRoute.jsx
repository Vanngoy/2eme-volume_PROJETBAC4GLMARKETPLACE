import { Navigate, useLocation } from "react-router-dom";
import { useAuth, getPostAuthPath } from "../context/AuthContext";

/**
 * Enfants visibles uniquement si connecté.
 * Optionnel : liste de rôles requis (au moins un).
 * Optionnel : requireVerifiedPrestataire pour les routes « plein » prestataire.
 */
export function ProtectedRoute({
  children,
  roles = null,
  requireVerifiedPrestataire = false,
}) {
  const { user, booting } = useAuth();
  const location = useLocation();

  if (booting) {
    return (
      <div className="boot-screen">
        <div className="spinner" aria-hidden />
        <p>Chargement…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (user.profile?.is_blocked) {
    return <Navigate to="/blocked" replace />;
  }

  const userRoles = user.roles ?? [];

  if (roles?.length) {
    const ok = roles.some((r) => {
      if (r === "admin" && user.is_superuser) return true;
      return userRoles.includes(r);
    });
    if (!ok) {
      return <Navigate to={getPostAuthPath(user)} replace />;
    }
  }

  if (requireVerifiedPrestataire) {
    const isPrestataire = userRoles.includes("prestataire");
    const verified = user.profile?.is_verified;
    if (isPrestataire && !verified) {
      return <Navigate to="/waiting-approval" replace />;
    }
  }

  return children;
}
