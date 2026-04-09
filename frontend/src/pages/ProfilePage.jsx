import { useEffect, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

export function ProfilePage() {
  const { refreshProfile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState(null);
  const [form, setForm] = useState({
    phone: "",
    location: "",
    bio: "",
  });

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get("/api/profile/");
        setForm({
          phone: data.phone ?? "",
          location: data.location ?? "",
          bio: data.bio ?? "",
        });
      } catch {
        setMsg("Impossible de charger le profil.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      await api.patch("/api/profile/", form);
      await refreshProfile();
      setMsg("Profil enregistré.");
    } catch {
      setMsg("Enregistrement impossible.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="page-stack center-muted">
        <div className="spinner" />
      </div>
    );
  }

  return (
    <div className="page-stack">
      <div className="page-header">
        <h1>Mon profil</h1>
        <p className="page-lead">Informations visibles ou utiles à la marketplace.</p>
      </div>
      <form className="card form-card" onSubmit={handleSubmit}>
        {msg && (
          <div
            className={`alert ${msg.includes("enregistré") ? "alert-success" : "alert-error"}`}
            role="status"
          >
            {msg}
          </div>
        )}
        <label className="field">
          <span>Téléphone</span>
          <input
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            placeholder="+33 …"
          />
        </label>
        <label className="field">
          <span>Localisation</span>
          <input
            value={form.location}
            onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
            placeholder="Ville, région…"
          />
        </label>
        <label className="field">
          <span>Bio</span>
          <textarea
            rows={4}
            value={form.bio}
            onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))}
            placeholder="Quelques mots sur vous ou votre activité…"
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Enregistrement…" : "Enregistrer"}
        </button>
      </form>
    </div>
  );
}
