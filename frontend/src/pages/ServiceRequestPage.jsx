import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { getApiError } from "../utils/apiError";

export function ServiceRequestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [service, setService] = useState(null);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.get(`/api/services/${id}/`);
        if (!cancelled) setService(data);
      } catch (e) {
        if (!cancelled) setError(getApiError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/api/requests/", {
        service: Number(id),
        description: description.trim(),
      });
      navigate("/client/dashboard", { replace: true });
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="center-muted">
        <div className="spinner" aria-hidden />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="page-stack">
        <div className="alert alert-error">{error || "Service introuvable."}</div>
        <Link to="/services">Retour</Link>
      </div>
    );
  }

  return (
    <div className="page-stack">
      <p>
        <Link to={`/services/${id}`}>← {service.name}</Link>
      </p>
      <div className="page-header">
        <h1>Demande de service</h1>
        <p className="page-lead">
          Décrivez votre besoin. Le prestataire recevra votre demande et pourra l’accepter
          ou la refuser.
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form className="form card form-card" onSubmit={handleSubmit}>
        <label className="field">
          <span>Votre message</span>
          <textarea
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Contexte, délais, lieu d’intervention…"
            rows={6}
          />
        </label>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Envoi…" : "Envoyer la demande"}
          </button>
          <Link to={`/services/${id}`} className="btn btn-secondary">
            Annuler
          </Link>
        </div>
      </form>
    </div>
  );
}
