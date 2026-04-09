import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth, getPostAuthPath } from "../context/AuthContext";

export function Login() {
  const { login, user, loading, error, setError, booting } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname;

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  if (booting) {
    return (
      <div className="boot-screen">
        <div className="spinner" />
      </div>
    );
  }

  if (user && !user.profile?.is_blocked) {
    return <Navigate to={from || getPostAuthPath(user)} replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      const data = await login(email.trim(), password);
      navigate(from || getPostAuthPath(data.user), { replace: true });
    } catch {
      /* erreur affichée via error state */
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-head">
          <h1>Connexion</h1>
          <p className="auth-sub">Accédez à votre espace marketplace.</p>
        </div>
        <form onSubmit={handleSubmit} className="form">
          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}
          <label className="field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="vous@exemple.com"
            />
          </label>
          <label className="field">
            <span>Mot de passe</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </label>
          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? "Connexion…" : "Se connecter"}
          </button>
        </form>
        <p className="auth-footer">
          Pas encore de compte ? <Link to="/register">Créer un compte</Link>
        </p>
      </div>
    </div>
  );
}
