import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { getApiError } from "../utils/apiError";

const RDC_CITIES = [
  "Kinshasa",
  "Lubumbashi",
  "Mbuji-Mayi",
  "Kananga",
  "Kisangani",
  "Bukavu",
  "Goma",
  "Matadi",
  "Kolwezi",
  "Likasi",
];

export function PrestataireServiceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!isEdit) return undefined;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.get(`/api/services/${id}/`);
        if (cancelled) return;
        setName(data.name);
        setDescription(data.description);
        setPrice(String(data.price));
        setCategory(data.category);
        setCity(data.city);
        setIsActive(data.is_active);
      } catch (e) {
        if (!cancelled) setError(getApiError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, isEdit]);

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("name", name.trim());
      fd.append("description", description.trim());
      fd.append("price", price);
      fd.append("category", category.trim());
      fd.append("city", city.trim());
      fd.append("is_active", isActive ? "true" : "false");
      if (!isEdit || images.length > 0) {
        if (images.length < 1) {
          setError("Ajoutez au moins une image (1 à 4).");
          setSubmitting(false);
          return;
        }
        if (images.length > 4) {
          setError("Maximum 4 images.");
          setSubmitting(false);
          return;
        }
        for (const file of images) {
          fd.append("images", file);
        }
      }

      if (isEdit) {
        await api.put(`/api/services/${id}/`, fd);
      } else {
        await api.post("/api/services/", fd);
      }
      navigate("/prestataire/services");
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!isEdit) return;
    if (!window.confirm("Supprimer définitivement ce service ?")) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.delete(`/api/services/${id}/`);
      navigate("/prestataire/services");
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

  return (
    <div className="page-stack">
      <p>
        <Link to="/prestataire/services">← Mes services</Link>
      </p>
      <div className="page-header">
        <h1>{isEdit ? "Modifier le service" : "Nouveau service"}</h1>
        <p className="page-lead">
          {isEdit
            ? "Laissez le champ images vide pour conserver les photos actuelles. Sinon, envoyez 1 à 4 nouvelles images."
            : "Ajoutez entre 1 et 4 images."}
        </p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form className="form card form-card" onSubmit={handleSubmit} style={{ maxWidth: 560 }}>
        <label className="field">
          <span>Nom</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label className="field">
          <span>Description</span>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={5}
          />
        </label>
        <label className="field">
          <span>Prix</span>
          <input
            type="number"
            step="0.01"
            min="0"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span>Catégorie</span>
          <input value={category} onChange={(e) => setCategory(e.target.value)} required />
        </label>
        <label className="field">
          <span>Ville (RDC)</span>
          <input
            value={city}
            onChange={(e) => setCity(e.target.value)}
            required
            list="rdc-cities-form"
          />
        </label>
        <datalist id="rdc-cities-form">
          {RDC_CITIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <label className="check-row">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
          />
          <span>
            <strong>Service actif</strong>
            <small>Visible dans la liste publique lorsqu’il est coché.</small>
          </span>
        </label>
        <label className="field">
          <span>Images {isEdit ? "(optionnel)" : ""}</span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setImages(Array.from(e.target.files ?? []))}
          />
        </label>
        <div className="btn-row">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? "Enregistrement…" : "Enregistrer"}
          </button>
          <Link to="/prestataire/services" className="btn btn-secondary">
            Annuler
          </Link>
          {isEdit && (
            <button
              type="button"
              className="btn btn-secondary"
              style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
              disabled={submitting}
              onClick={handleDelete}
            >
              Supprimer
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
