import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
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

export function ServicesList() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [city, setCity] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (category.trim()) params.set("category", category.trim());
        if (city.trim()) params.set("city", city.trim());
        const q = params.toString();
        const { data } = await api.get(`/api/services/${q ? `?${q}` : ""}`);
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
  }, [search, category, city]);

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Services</h1>
        <p className="page-lead">
          Parcourez les prestations publiées par des prestataires vérifiés.
        </p>
      </div>

      <div className="card">
        <div className="form" style={{ gap: "0.75rem" }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: "0.75rem",
            }}
          >
            <label className="field">
              <span>Recherche</span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nom du service"
              />
            </label>
            <label className="field">
              <span>Catégorie</span>
              <input
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Ex. Plomberie"
                list="service-categories"
              />
            </label>
            <label className="field">
              <span>Ville</span>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Ville"
                list="rdc-cities"
              />
            </label>
          </div>
          <datalist id="rdc-cities">
            {RDC_CITIES.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <datalist id="service-categories" />
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="center-muted">
          <div className="spinner" aria-hidden />
          <span className="muted">Chargement…</span>
        </div>
      ) : items.length === 0 ? (
        <p className="muted">Aucun service ne correspond à ces critères.</p>
      ) : (
        <ul className="service-grid">
          {items.map((s) => (
            <li key={s.id} className="card service-card">
              <Link to={`/services/${s.id}`} className="service-card-link">
                <div className="service-card-thumb">
                  {s.images?.[0]?.image ? (
                    <img src={s.images[0].image} alt="" />
                  ) : (
                    <span className="muted">Pas d’image</span>
                  )}
                </div>
                <h2>{s.name}</h2>
                <p className="muted service-card-meta">
                  {s.city} · {s.category}
                </p>
                <p className="service-card-price">
                  {Number(s.price).toLocaleString("fr-FR", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
