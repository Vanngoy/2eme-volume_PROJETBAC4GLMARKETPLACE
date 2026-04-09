import { Link, NavLink, Outlet } from "react-router-dom";
import { getPostAuthPath, useAuth } from "../context/AuthContext";

export function AppShell() {
  const { user, logout } = useAuth();
  const roles = user?.roles ?? [];

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to={user ? getPostAuthPath(user) : "/"} className="brand">
          <span className="brand-mark" />
          Marketplace
        </Link>
        <nav className="app-nav" aria-label="Navigation principale">
          <NavLink
            to="/services"
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Services
          </NavLink>
          {user?.profile?.prestataire_pending && (
            <NavLink
              to="/waiting-approval"
              className={({ isActive }) =>
                isActive ? "nav-link nav-highlight active" : "nav-link nav-highlight"
              }
            >
              Validation
            </NavLink>
          )}
          {(user?.is_superuser || roles.includes("admin")) && (
            <NavLink
              to="/admin/dashboard"
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              Admin
            </NavLink>
          )}
          {roles.includes("client") && (
            <NavLink
              to="/client/dashboard"
              className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
            >
              Espace client
            </NavLink>
          )}
          {roles.includes("prestataire") && user?.profile?.is_verified && (
            <>
              <NavLink
                to="/prestataire/dashboard"
                className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
              >
                Espace prestataire
              </NavLink>
              <NavLink
                to="/prestataire/services"
                className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
              >
                Mes offres
              </NavLink>
            </>
          )}
          <NavLink
            to="/profile"
            className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}
          >
            Profil
          </NavLink>
        </nav>
        <div className="header-user">
          <span className="user-email">{user?.email}</span>
          <button type="button" className="btn btn-ghost" onClick={() => logout()}>
            Déconnexion
          </button>
        </div>
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
