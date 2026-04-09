import { Link, Navigate } from "react-router-dom";
import { useAuth, getPostAuthPath } from "../context/AuthContext";

export function Home() {
  const { user, booting } = useAuth();

  if (booting) {
    return (
      <div className="boot-screen">
        <div className="spinner" />
      </div>
    );
  }

  if (user && !user.profile?.is_blocked) {
    return <Navigate to={getPostAuthPath(user)} replace />;
  }

  return (
    <div className="public-home">
      <header className="public-header">
        <div className="brand">
          <span className="brand-mark" />
          Marketplace
        </div>
        <div className="public-actions">
          <Link to="/login" className="btn btn-ghost">
            Connexion
          </Link>
          <Link to="/register" className="btn btn-primary">
            Inscription
          </Link>
        </div>
      </header>
      <section className="hero">
        <div className="hero-inner">
          <p className="hero-kicker">Services &amp; confiance</p>
          <h1>Trouvez le bon prestataire, en toute simplicité.</h1>
          <p className="hero-lead">
            Une plateforme pensée pour les clients et les professionnels : comptes
            séparés, profils vérifiés et parcours clairs.
          </p>
          <div className="hero-cta">
            <Link to="/services" className="btn btn-primary btn-lg">
              Parcourir les services
            </Link>
            <Link to="/register" className="btn btn-secondary btn-lg">
              Créer un compte
            </Link>
            <Link to="/login" className="btn btn-ghost btn-lg">
              J’ai déjà un compte
            </Link>
          </div>
        </div>
      </section>
      <footer className="public-footer">
        <span>© {new Date().getFullYear()} Marketplace</span>
      </footer>
    </div>
  );
}
