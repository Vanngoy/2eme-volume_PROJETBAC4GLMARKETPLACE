import { Link, Outlet } from "react-router-dom";
import { getPostAuthPath, useAuth } from "../context/AuthContext";

export function MarketplaceLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="public-home">
      <header className="public-header">
        <Link to="/" className="brand">
          <span className="brand-mark" />
          Marketplace
        </Link>
        <div className="public-actions">
          {user ? (
            <>
              <Link to={getPostAuthPath(user)} className="btn btn-ghost">
                Mon espace
              </Link>
              <button type="button" className="btn btn-secondary" onClick={() => logout()}>
                Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost">
                Connexion
              </Link>
              <Link to="/register" className="btn btn-primary">
                Inscription
              </Link>
            </>
          )}
        </div>
      </header>
      <main className="app-main" style={{ maxWidth: 1100 }}>
        <Outlet />
      </main>
      <footer className="public-footer">
        <span>© {new Date().getFullYear()} Marketplace</span>
      </footer>
    </div>
  );
}
