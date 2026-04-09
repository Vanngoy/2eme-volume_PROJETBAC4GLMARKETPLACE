import { Link, Navigate } from "react-router-dom";
import { useAuth, getPostAuthPath } from "../context/AuthContext";

export function WaitingApproval() {
  const { user, refreshProfile } = useAuth();
  const roles = user?.roles ?? [];
  const hasClient = roles.includes("client");

  if (user && !user.profile?.prestataire_pending) {
    return <Navigate to={getPostAuthPath(user)} replace />;
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Validation en cours</h1>
        <p className="page-lead">
          Votre profil prestataire doit être validé par un administrateur avant d’accéder
          à l’ensemble des fonctionnalités.
        </p>
      </div>
      <div className="card card-accent">
        <p>
          Vous recevrez l’accès complet dès qu’un administrateur aura vérifié votre
          compte. En attendant, vous pouvez mettre à jour votre profil ou utiliser
          l’espace client si vous l’avez coché à l’inscription.
        </p>
        <div className="btn-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => refreshProfile().catch(() => {})}
          >
            Actualiser le statut
          </button>
          {hasClient && (
            <Link to="/client/dashboard" className="btn btn-primary">
              Espace client
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
