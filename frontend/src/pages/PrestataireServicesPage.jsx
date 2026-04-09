import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { getApiError } from "../utils/apiError";

export function PrestataireServicesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.get("/api/services/?mine=1");
        if (!cancelled) setItems(Array.isArray(data) ? data : data.results ?? []);
      } catch (e) {
        if (!cancelled) setError(getApiError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Mes services</h1>
        <p className="page-lead">Créez, modifiez ou désactivez vos offres.</p>
      </div>
      <div className="btn-row">
        <Link to="/prestataire/services/new" className="btn btn-primary">
          Nouveau service
        </Link>
        <Link to="/prestataire/dashboard" className="btn btn-secondary">
          Tableau de bord
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="center-muted">
          <div className="spinner" aria-hidden />
        </div>
      ) : items.length === 0 ? (
        <p className="muted">Vous n’avez pas encore créé de service.</p>
      ) : (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Ville</th>
                  <th>Statut</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td>{s.city}</td>
                    <td>{s.is_active ? "Actif" : "Inactif"}</td>
                    <td>
                      <Link to={`/prestataire/services/${s.id}/edit`} className="btn btn-sm btn-secondary">
                        Modifier
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
