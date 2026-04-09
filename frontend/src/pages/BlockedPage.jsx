import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export function BlockedPage() {
  const { logout, user } = useAuth();

  return (
    <div className="auth-page">
      <div className="auth-card status-card">
        <div className="status-icon status-icon-danger" aria-hidden />
        <h1>Compte suspendu</h1>
        <p className="auth-sub">
          Votre accès à la plateforme a été restreint. Si vous pensez qu’il s’agit
          d’une erreur, contactez le support.
        </p>
        {user ? (
          <button type="button" className="btn btn-primary btn-block" onClick={() => logout()}>
            Fermer la session
          </button>
        ) : (
          <Link to="/login" className="btn btn-primary btn-block">
            Retour à la connexion
          </Link>
        )}
      </div>
    </div>
  );
}
