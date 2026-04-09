import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { getApiError } from "../utils/apiError";

export function ServiceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const roles = user?.roles ?? [];
  const isClient = roles.includes("client");
  const [service, setService] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState(null);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [{ data: s }, { data: revData }] = await Promise.all([
          api.get(`/api/services/${id}/`),
          api.get(`/api/reviews/?service=${id}`),
        ]);
        if (!cancelled) {
          setService(s);
          setReviews(Array.isArray(revData) ? revData : revData.results ?? []);
        }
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

  async function submitReview(e) {
    e.preventDefault();
    setReviewSubmitting(true);
    setReviewError(null);
    setReviewSuccess(false);
    try {
      await api.post("/api/reviews/", {
        service: Number(id),
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewSuccess(true);
      setReviewComment("");
      const { data } = await api.get(`/api/reviews/?service=${id}`);
      setReviews(Array.isArray(data) ? data : data.results ?? []);
    } catch (err) {
      setReviewError(getApiError(err));
    } finally {
      setReviewSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="center-muted">
        <div className="spinner" aria-hidden />
        <span className="muted">Chargement…</span>
      </div>
    );
  }

  if (error || !service) {
    return (
      <div className="page-stack">
        <div className="alert alert-error">{error || "Service introuvable."}</div>
        <Link to="/services">Retour aux services</Link>
      </div>
    );
  }

  const p = service.prestataire;

  return (
    <div className="page-stack">
      <p>
        <Link to="/services">← Services</Link>
      </p>
      <div className="page-header">
        <h1>{service.name}</h1>
        <p className="page-lead">
          {service.city} · {service.category}
        </p>
      </div>

      <div className="service-gallery">
        {(service.images ?? []).map((img) => (
          <a key={img.id} href={img.image} target="_blank" rel="noreferrer">
            <img src={img.image} alt="" className="service-gallery-img" />
          </a>
        ))}
      </div>

      <div className="grid-cards">
        <article className="card">
          <h2>Prix</h2>
          <p className="service-price-big">
            {Number(service.price).toLocaleString("fr-FR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </article>
        <article className="card">
          <h2>Prestataire</h2>
          <p>{p?.email}</p>
          {(p?.first_name || p?.last_name) && (
            <p className="muted">
              {p.first_name} {p.last_name}
            </p>
          )}
        </article>
      </div>

      <div className="card">
        <h2>Description</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{service.description}</p>
      </div>

      <div className="btn-row">
        {isClient && (
          <Link to={`/services/${id}/demande`} className="btn btn-primary">
            Demander ce service
          </Link>
        )}
        {!user && (
          <span className="muted">
            <Link to="/login">Connectez-vous</Link> en tant que client pour demander ce
            service.
          </span>
        )}
      </div>

      <div className="card">
        <h2>Avis</h2>
        {reviews.length === 0 ? (
          <p className="muted">Pas encore d’avis.</p>
        ) : (
          <ul className="review-list">
            {reviews.map((r) => (
              <li key={r.id}>
                <strong>{r.rating}/5</strong>
                <span className="muted"> — {r.user_email}</span>
                {r.comment && <p>{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}

        {isClient && (
          <form className="form" style={{ marginTop: "1rem" }} onSubmit={submitReview}>
            <h3 style={{ fontSize: "1rem" }}>Laisser un avis</h3>
            <p className="muted" style={{ fontSize: "0.875rem" }}>
              Réservé aux clients après une prestation marquée « terminée » par le
              prestataire.
            </p>
            {reviewError && <div className="alert alert-error">{reviewError}</div>}
            {reviewSuccess && (
              <div className="alert alert-success">Merci, votre avis a été enregistré.</div>
            )}
            <label className="field">
              <span>Note (1 à 5)</span>
              <input
                type="number"
                min={1}
                max={5}
                value={reviewRating}
                onChange={(e) => setReviewRating(Number(e.target.value))}
              />
            </label>
            <label className="field">
              <span>Commentaire</span>
              <textarea
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                rows={3}
              />
            </label>
            <button type="submit" className="btn btn-secondary" disabled={reviewSubmitting}>
              {reviewSubmitting ? "Envoi…" : "Publier l’avis"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
