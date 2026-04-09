import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { getApiError } from "../utils/apiError";

const STATUS_LABEL = {
  pending: "En attente",
  accepted: "Acceptée",
  rejected: "Refusée",
  paid: "Payée",
  in_progress: "En cours",
  completed: "Terminée",
};

const PAYMENT_STATUS_LABEL = {
  pending: "En attente",
  paid: "Payé",
  released: "Libéré",
};

export function DashboardPrestataire() {
  const [stats, setStats] = useState(null);
  const [requests, setRequests] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionId, setActionId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get("/api/prestataire/dashboard/");
      setStats(data.stats ?? null);
      setRequests(data.requests ?? []);
      setPayments(data.payments ?? []);
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function setStatus(pk, status) {
    setActionId(pk);
    setError(null);
    try {
      await api.put(`/api/requests/${pk}/`, { status });
      await load();
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setActionId(null);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Espace prestataire</h1>
        <p className="page-lead">
          Statistiques, demandes et paiements reçus (simulation).
        </p>
      </div>

      <div className="btn-row">
        <Link to="/prestataire/services" className="btn btn-primary">
          Mes services
        </Link>
        <Link to="/services" className="btn btn-secondary">
          Vitrine publique
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading && !stats ? (
        <div className="center-muted">
          <div className="spinner" aria-hidden />
          <span className="muted">Chargement…</span>
        </div>
      ) : stats ? (
        <div className="grid-cards">
          <article className="card card-accent">
            <h2>Total demandes</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.total}</p>
          </article>
          <article className="card">
            <h2>En attente</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.pending}</p>
          </article>
          <article className="card">
            <h2>Acceptées</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.accepted}</p>
          </article>
          <article className="card">
            <h2>Payées</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.paid}</p>
          </article>
          <article className="card">
            <h2>En cours</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.in_progress}</p>
          </article>
          <article className="card">
            <h2>Refusées</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.rejected}</p>
          </article>
          <article className="card">
            <h2>Terminées</h2>
            <p style={{ fontSize: "1.75rem", fontWeight: 600 }}>{stats.completed}</p>
          </article>
          <article className="card card-accent">
            <h2>Total net (simulation)</h2>
            <p style={{ fontSize: "1.35rem", fontWeight: 600 }}>{stats.earnings_net}</p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Somme des montants prestataire (paiements payés ou libérés).
            </p>
          </article>
        </div>
      ) : null}

      <div className="card table-card">
        <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ fontSize: "1.05rem", margin: 0 }}>Demandes reçues</h2>
        </div>
        {loading ? (
          <div className="table-loading">
            <div className="spinner" aria-hidden />
          </div>
        ) : requests.length === 0 ? (
          <p className="muted" style={{ padding: "1.5rem" }}>
            Aucune demande pour le moment.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Service</th>
                  <th>Description</th>
                  <th>Statut</th>
                  <th>Paiement</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.client?.email}</td>
                    <td>{r.service_name ?? `#${r.service}`}</td>
                    <td style={{ maxWidth: 200, whiteSpace: "pre-wrap" }}>{r.description}</td>
                    <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                    <td style={{ fontSize: "0.8125rem" }}>
                      {r.payment ? (
                        <>
                          {PAYMENT_STATUS_LABEL[r.payment.status] ?? r.payment.status}
                          <br />
                          <span className="muted">
                            {r.payment.amount_total} total · {r.payment.amount_prestataire}{" "}
                            net
                          </span>
                        </>
                      ) : r.status === "accepted" ? (
                        <span className="muted">En attente du client</span>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                    <td>
                      {r.created_at
                        ? new Date(r.created_at).toLocaleString("fr-FR")
                        : "—"}
                    </td>
                    <td>
                      <div className="table-actions">
                        {r.status === "pending" && (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm btn-primary"
                              disabled={actionId === r.id}
                              onClick={() => setStatus(r.id, "accepted")}
                            >
                              Accepter
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-secondary"
                              disabled={actionId === r.id}
                              onClick={() => setStatus(r.id, "rejected")}
                            >
                              Refuser
                            </button>
                          </>
                        )}
                        {r.status === "paid" && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={actionId === r.id}
                            onClick={() => setStatus(r.id, "in_progress")}
                          >
                            Démarrer
                          </button>
                        )}
                        {r.status === "in_progress" && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={actionId === r.id}
                            onClick={() => setStatus(r.id, "completed")}
                          >
                            Terminer
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card table-card">
        <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ fontSize: "1.05rem", margin: 0 }}>Paiements reçus</h2>
        </div>
        {payments.length === 0 ? (
          <p className="muted" style={{ padding: "1.5rem" }}>
            Aucun paiement enregistré pour l’instant.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Demande</th>
                  <th>Total</th>
                  <th>Commission</th>
                  <th>Net</th>
                  <th>Statut</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.client_email}</td>
                    <td>#{p.service_request}</td>
                    <td>{p.amount_total}</td>
                    <td>{p.commission}</td>
                    <td>{p.amount_prestataire}</td>
                    <td>{PAYMENT_STATUS_LABEL[p.status] ?? p.status}</td>
                    <td>
                      {p.created_at
                        ? new Date(p.created_at).toLocaleString("fr-FR")
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
