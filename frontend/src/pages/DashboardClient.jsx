import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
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
  pending: "Paiement en attente",
  paid: "Payé",
  released: "Fonds libérés",
};

export function DashboardClient() {
  const { user } = useAuth();
  const uid = user?.id;
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [amounts, setAmounts] = useState({});
  const [payingId, setPayingId] = useState(null);

  const loadRequests = useCallback(async () => {
    if (!uid) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get("/api/requests/");
      const list = Array.isArray(data) ? data : data.results ?? [];
      const mine = list.filter((r) => r.client?.id === uid || r.client === uid);
      setRequests(mine);
      setAmounts((prev) => {
        const next = { ...prev };
        for (const r of mine) {
          if (
            r.status === "accepted" &&
            !r.payment &&
            next[r.id] === undefined &&
            r.service_price != null
          ) {
            next[r.id] = String(r.service_price);
          }
        }
        return next;
      });
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function pay(requestId) {
    const raw = amounts[requestId];
    const amount_total = raw != null && String(raw).trim() !== "" ? String(raw).trim() : null;
    if (!amount_total) {
      setError("Indiquez un montant valide.");
      return;
    }
    setPayingId(requestId);
    setError(null);
    setSuccess(null);
    try {
      await api.post("/api/payments/pay/", {
        service_request_id: requestId,
        amount_total,
      });
      setSuccess("Paiement enregistré (simulation). La demande est maintenant « payée ».");
      await loadRequests();
    } catch (e) {
      setError(getApiError(e));
    } finally {
      setPayingId(null);
    }
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Espace client</h1>
        <p className="page-lead">
          Parcourez les services et suivez vos demandes adressées aux prestataires.
        </p>
      </div>
      <div className="btn-row">
        <Link to="/services" className="btn btn-primary">
          Voir les services
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="card table-card">
        <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ fontSize: "1.05rem", margin: 0 }}>Mes demandes</h2>
        </div>
        {loading ? (
          <div className="table-loading">
            <div className="spinner" aria-hidden />
          </div>
        ) : requests.length === 0 ? (
          <p className="muted" style={{ padding: "1.5rem" }}>
            Vous n’avez pas encore de demande. Explorez le{" "}
            <Link to="/services">catalogue</Link>.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Description</th>
                  <th>Statut</th>
                  <th>Paiement</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>{r.service_name ?? `#${r.service}`}</td>
                    <td style={{ maxWidth: 220, whiteSpace: "pre-wrap" }}>{r.description}</td>
                    <td>{STATUS_LABEL[r.status] ?? r.status}</td>
                    <td>
                      {r.payment ? (
                        <span className="muted" style={{ fontSize: "0.8125rem" }}>
                          {PAYMENT_STATUS_LABEL[r.payment.status] ?? r.payment.status}
                          <br />
                          Total : {r.payment.amount_total} · Net prestataire :{" "}
                          {r.payment.amount_prestataire}
                        </span>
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
                      {r.status === "accepted" && !r.payment ? (
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "0.35rem",
                            minWidth: 140,
                          }}
                        >
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            style={{
                              padding: "0.45rem 0.5rem",
                              fontSize: "0.875rem",
                              border: "1px solid var(--border)",
                              borderRadius: "var(--radius-sm)",
                            }}
                            value={amounts[r.id] ?? ""}
                            onChange={(e) =>
                              setAmounts((prev) => ({ ...prev, [r.id]: e.target.value }))
                            }
                            aria-label="Montant à payer"
                          />
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={payingId === r.id}
                            onClick={() => pay(r.id)}
                          >
                            {payingId === r.id ? "Paiement…" : "Payer (simulation)"}
                          </button>
                        </div>
                      ) : null}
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
