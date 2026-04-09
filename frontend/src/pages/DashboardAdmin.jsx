import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";

const PAYMENT_STATUS_LABEL = {
  pending: "En attente",
  paid: "Payé",
  released: "Libéré",
};

export function DashboardAdmin() {
  const [stats, setStats] = useState(null);
  const [monthLabel, setMonthLabel] = useState("");
  const [dashLoading, setDashLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [userFilter, setUserFilter] = useState("all");
  const [payments, setPayments] = useState([]);
  const [payLoading, setPayLoading] = useState(true);
  const [payErr, setPayErr] = useState(null);
  const [payBusyId, setPayBusyId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const { data } = await api.get("/api/admin/dashboard/");
      setStats(data.stats ?? null);
      setMonthLabel(data.month_label ?? "");
    } catch {
      setErr("Impossible de charger les indicateurs.");
    } finally {
      setDashLoading(false);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    setErr(null);
    try {
      const { data } = await api.get("/api/admin/users/");
      setUsers(Array.isArray(data) ? data : data.results ?? []);
    } catch {
      setErr("Impossible de charger les utilisateurs.");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadPayments = useCallback(async () => {
    setPayErr(null);
    setPayLoading(true);
    try {
      const { data } = await api.get("/api/payments/");
      setPayments(Array.isArray(data) ? data : data.results ?? []);
    } catch {
      setPayErr("Impossible de charger les paiements.");
    } finally {
      setPayLoading(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all([loadDashboard(), loadUsers(), loadPayments()]);
    } finally {
      setRefreshing(false);
    }
  }, [loadDashboard, loadUsers, loadPayments]);

  useEffect(() => {
    loadDashboard();
    loadUsers();
    loadPayments();
  }, [loadDashboard, loadUsers, loadPayments]);

  async function toggleBlock(u, nextBlocked) {
    setBusyId(u.id);
    setErr(null);
    try {
      await api.post("/api/admin/block-user/", {
        user_id: u.id,
        is_blocked: nextBlocked,
      });
      await refreshAll();
    } catch {
      setErr("Action impossible.");
    } finally {
      setBusyId(null);
    }
  }

  async function verify(u) {
    setBusyId(u.id);
    setErr(null);
    try {
      await api.post("/api/admin/verify-prestataire/", { user_id: u.id });
      await refreshAll();
    } catch {
      setErr("Vérification impossible (rôle prestataire requis).");
    } finally {
      setBusyId(null);
    }
  }

  async function releasePayment(paymentId) {
    setPayBusyId(paymentId);
    setPayErr(null);
    try {
      await api.post("/api/payments/release/", { payment_id: paymentId });
      await Promise.all([loadPayments(), loadDashboard()]);
    } catch {
      setPayErr("Libération impossible (statut ou droits).");
    } finally {
      setPayBusyId(null);
    }
  }

  const filteredUsers = useMemo(() => {
    if (userFilter === "pending_prestataire") {
      return users.filter(
        (u) => u.roles?.includes("prestataire") && !u.profile?.is_verified,
      );
    }
    return users;
  }, [users, userFilter]);

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? null;
  const pendingCount =
    stats?.prestataires_pending ??
    users.filter((u) => u.roles?.includes("prestataire") && !u.profile?.is_verified).length;

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Administration</h1>
        <p className="page-lead">
          Tableau de bord : commissions, inscriptions prestataires et suivi des paiements
          (simulation).
          {monthLabel ? (
            <>
              {" "}
              Période « mois en cours » : <strong>{monthLabel}</strong>.
            </>
          ) : null}
        </p>
      </div>

      <div className="btn-row">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={refreshing}
          onClick={() => refreshAll()}
        >
          {refreshing ? "Actualisation…" : "Rafraîchir tout"}
        </button>
      </div>

      {err && (
        <div className="alert alert-error" role="alert">
          {err}
        </div>
      )}

      {dashLoading && !stats ? (
        <div className="center-muted">
          <div className="spinner" aria-hidden />
          <span className="muted">Chargement des indicateurs…</span>
        </div>
      ) : stats ? (
        <div className="grid-cards">
          <article className="card card-accent">
            <h2>Commissions (mois)</h2>
            <p style={{ fontSize: "1.65rem", fontWeight: 600, margin: 0 }}>
              {stats.commissions_month}
            </p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Plateforme — paiements payés ou libérés créés ce mois-ci.
            </p>
          </article>
          <article className="card">
            <h2>Commissions (cumul)</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.commissions_all_time}
            </p>
          </article>
          <article className="card">
            <h2>Volume encaissé (mois)</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.payments_volume_month}
            </p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Somme des montants totaux des paiements du mois.
            </p>
          </article>
          <article className="card">
            <h2>Paiements ce mois</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.payments_count_month}
            </p>
          </article>
          <article className="card">
            <h2>À libérer</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.payments_pending_release}
            </p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Paiements au statut « payé » en attente de libération.
            </p>
          </article>
          <article className={`card ${pendingCount > 0 ? "card-accent" : ""}`}>
            <h2>Inscriptions en attente</h2>
            <p style={{ fontSize: "1.65rem", fontWeight: 600, margin: 0 }}>{pendingCount}</p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Prestataires non encore validés par un admin.
            </p>
          </article>
          <article className="card">
            <h2>Prestataires validés</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.prestataires_verified}
            </p>
          </article>
          <article className="card">
            <h2>Clients (comptes)</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.clients_count}
            </p>
          </article>
          <article className="card">
            <h2>Utilisateurs</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.users_total}
            </p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Comptes bloqués : {stats.blocked_users}
            </p>
          </article>
          <article className="card">
            <h2>Demandes de service</h2>
            <p style={{ fontSize: "1.5rem", fontWeight: 600, margin: 0 }}>
              {stats.service_requests_total}
            </p>
            <p className="muted" style={{ fontSize: "0.8125rem", marginTop: "0.35rem" }}>
              Toutes les demandes enregistrées sur la plateforme.
            </p>
          </article>
        </div>
      ) : null}

      <div className="card table-card">
        <div
          style={{
            padding: "1rem 1.25rem",
            borderBottom: "1px solid var(--border)",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "0.75rem",
          }}
        >
          <div>
            <h2 style={{ fontSize: "1.05rem", margin: 0 }}>Utilisateurs</h2>
            <p className="muted" style={{ fontSize: "0.875rem", margin: "0.35rem 0 0" }}>
              Validation des prestataires, blocage et dossiers.
            </p>
          </div>
          <div className="table-actions" role="group" aria-label="Filtrer la liste">
            <button
              type="button"
              className={`btn btn-sm ${userFilter === "all" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => setUserFilter("all")}
            >
              Tous
            </button>
            <button
              type="button"
              className={`btn btn-sm ${
                userFilter === "pending_prestataire" ? "btn-primary" : "btn-secondary"
              }`}
              onClick={() => setUserFilter("pending_prestataire")}
            >
              Inscriptions en attente ({pendingCount})
            </button>
          </div>
        </div>
        {loading ? (
          <div className="table-loading">
            <div className="spinner" aria-hidden />
            <span>Chargement…</span>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Rôles</th>
                  <th>Bloqué</th>
                  <th>Vérifié</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted" style={{ padding: "1.5rem" }}>
                      Aucun utilisateur dans ce filtre.
                    </td>
                  </tr>
                ) : (
                  filteredUsers.map((u) => (
                    <tr key={u.id}>
                      <td>{u.email}</td>
                      <td>
                        <span className="tag-list">
                          {(u.roles ?? []).map((r) => (
                            <span key={r} className="tag">
                              {r}
                            </span>
                          ))}
                        </span>
                      </td>
                      <td>{u.profile?.is_blocked ? "Oui" : "Non"}</td>
                      <td>{u.profile?.is_verified ? "Oui" : "Non"}</td>
                      <td className="table-actions">
                        <button
                          type="button"
                          className={`btn btn-sm ${selectedUserId === u.id ? "btn-primary" : "btn-ghost"}`}
                          onClick={() =>
                            setSelectedUserId((cur) => (cur === u.id ? null : u.id))
                          }
                        >
                          {selectedUserId === u.id ? "Masquer dossier" : "Voir dossier"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          disabled={busyId === u.id}
                          onClick={() => toggleBlock(u, !u.profile?.is_blocked)}
                        >
                          {u.profile?.is_blocked ? "Débloquer" : "Bloquer"}
                        </button>
                        {u.roles?.includes("prestataire") && !u.profile?.is_verified && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={busyId === u.id}
                            onClick={() => verify(u)}
                          >
                            Valider prestataire
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedUser && (
        <section className="card admin-dossier">
          <div className="admin-dossier-head">
            <h2>Dossier prestataire</h2>
            <p className="muted">{selectedUser.email}</p>
          </div>
          <div className="admin-dossier-grid">
            <div className="admin-field">
              <span>Type prestataire</span>
              <strong>{selectedUser.profile?.prestataire_type || "-"}</strong>
            </div>
            <div className="admin-field">
              <span>Nom complet</span>
              <strong>
                {[
                  selectedUser.profile?.first_name,
                  selectedUser.profile?.last_name,
                  selectedUser.profile?.middle_name,
                ]
                  .filter(Boolean)
                  .join(" ") || "-"}
              </strong>
            </div>
            <div className="admin-field">
              <span>Date de naissance</span>
              <strong>{selectedUser.profile?.birth_date || "-"}</strong>
            </div>
            <div className="admin-field">
              <span>Téléphone</span>
              <strong>{selectedUser.profile?.phone || "-"}</strong>
            </div>
            <div className="admin-field">
              <span>Adresse particulier</span>
              <strong>{selectedUser.profile?.personal_address || "-"}</strong>
            </div>
            <div className="admin-field">
              <span>Entreprise</span>
              <strong>{selectedUser.profile?.company_name || "-"}</strong>
            </div>
            <div className="admin-field">
              <span>Secteur entreprise</span>
              <strong>{selectedUser.profile?.company_sector || "-"}</strong>
            </div>
            <div className="admin-field">
              <span>Adresse entreprise</span>
              <strong>{selectedUser.profile?.company_address || "-"}</strong>
            </div>
          </div>

          <div className="admin-docs">
            <div className="admin-field">
              <span>Pièce d'identité</span>
              {selectedUser.profile?.identity_document ? (
                <a href={selectedUser.profile.identity_document} target="_blank" rel="noreferrer">
                  Ouvrir la pièce
                </a>
              ) : (
                <strong>-</strong>
              )}
            </div>
            <div className="admin-field">
              <span>Documents RCCM / entreprise</span>
              {selectedUser.profile?.company_documents?.length ? (
                <div className="admin-doc-links">
                  {selectedUser.profile.company_documents.map((d, idx) => (
                    <a key={d.id} href={d.file} target="_blank" rel="noreferrer">
                      Document {idx + 1}
                    </a>
                  ))}
                </div>
              ) : (
                <strong>-</strong>
              )}
            </div>
          </div>
        </section>
      )}

      <div className="card table-card">
        <div style={{ padding: "1rem 1.25rem", borderBottom: "1px solid var(--border)" }}>
          <h2 style={{ fontSize: "1.05rem", margin: 0 }}>Paiements (simulation)</h2>
          <p className="muted" style={{ fontSize: "0.875rem", margin: "0.35rem 0 0" }}>
            Transactions, commissions et libération des fonds vers les prestataires.
          </p>
        </div>
        {payErr && (
          <div className="alert alert-error" style={{ margin: "1rem" }} role="alert">
            {payErr}
          </div>
        )}
        {payLoading ? (
          <div className="table-loading">
            <div className="spinner" aria-hidden />
            <span>Chargement…</span>
          </div>
        ) : payments.length === 0 ? (
          <p className="muted" style={{ padding: "1.5rem" }}>
            Aucun paiement enregistré.
          </p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Demande</th>
                  <th>Client</th>
                  <th>Prestataire</th>
                  <th>Total</th>
                  <th>Commission</th>
                  <th>Net prestataire</th>
                  <th>Statut</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td>{p.id}</td>
                    <td>#{p.service_request}</td>
                    <td>{p.client_email}</td>
                    <td>{p.prestataire_email}</td>
                    <td>{p.amount_total}</td>
                    <td>{p.commission}</td>
                    <td>{p.amount_prestataire}</td>
                    <td>{PAYMENT_STATUS_LABEL[p.status] ?? p.status}</td>
                    <td>
                      {p.created_at
                        ? new Date(p.created_at).toLocaleString("fr-FR")
                        : "—"}
                    </td>
                    <td>
                      {p.status === "paid" ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={payBusyId === p.id}
                          onClick={() => releasePayment(p.id)}
                        >
                          {payBusyId === p.id ? "…" : "Libérer"}
                        </button>
                      ) : (
                        <span className="muted">—</span>
                      )}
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
