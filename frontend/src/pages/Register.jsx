import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth, getPostAuthPath } from "../context/AuthContext";

export function Register() {
  const { register, user, loading, error, setError, booting } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [asClient, setAsClient] = useState(true);
  const [asPrestataire, setAsPrestataire] = useState(false);
  const [prestataireType, setPrestataireType] = useState("particulier");
  const [identityDocument, setIdentityDocument] = useState(null);
  const [rccmDocument, setRccmDocument] = useState(null);
  const [form, setForm] = useState({
    email: "",
    password: "",
    passwordConfirm: "",
    first_name: "",
    last_name: "",
    middle_name: "",
    birth_date: "",
    personal_address: "",
    phone: "",
    company_name: "",
    company_sector: "",
    company_address: "",
  });

  if (booting) return <div className="boot-screen"><div className="spinner" /></div>;
  if (user && !user.profile?.is_blocked) return <Navigate to={getPostAuthPath(user)} replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    try {
      const role_slugs = [];
      if (asClient) role_slugs.push("client");
      if (asPrestataire) role_slugs.push("prestataire");
      if (role_slugs.length === 0) {
        setError("Choisissez au moins un rôle : client ou prestataire.");
        return;
      }
      const payload = {
        email: form.email.trim(),
        password: form.password,
        password_confirm: form.passwordConfirm,
        role_slugs,
      };
      if (asPrestataire) {
        if (prestataireType === "particulier" && !identityDocument) {
          setError("Veuillez ajouter la photo de la pièce d'identité.");
          return;
        }
        if (prestataireType === "entreprise" && !rccmDocument) {
          setError("Veuillez ajouter la capture du RCCM.");
          return;
        }
        const formData = new FormData();
        formData.append("email", form.email.trim());
        formData.append("password", form.password);
        formData.append("password_confirm", form.passwordConfirm);
        formData.append("role_slugs", JSON.stringify(role_slugs));
        formData.append("prestataire_type", prestataireType);
        if (prestataireType === "particulier") {
          formData.append("first_name", form.first_name);
          formData.append("last_name", form.last_name);
          formData.append("middle_name", form.middle_name);
          formData.append("birth_date", form.birth_date);
          formData.append("personal_address", form.personal_address);
          formData.append("phone", form.phone);
          if (identityDocument) {
            formData.append("identity_document", identityDocument);
          }
        } else {
          formData.append("company_name", form.company_name);
          formData.append("company_sector", form.company_sector);
          formData.append("company_address", form.company_address);
          if (rccmDocument) {
            formData.append("rccm_document", rccmDocument);
          }
        }
        const data = await register(formData);
        navigate(getPostAuthPath(data.user), { replace: true });
        return;
      }
      const data = await register(payload);
      navigate(getPostAuthPath(data.user), { replace: true });
    } catch {
      // managed by auth context
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card auth-card-wide">
        <div className="auth-head"><h1>Inscription</h1><p className="auth-sub">Inscription guidée.</p></div>
        <form onSubmit={handleSubmit} className="form">
          {error && <div className="alert alert-error" role="alert">{error}</div>}

          {step === 1 && (
            <fieldset className="role-fieldset">
              <legend>Etape 1 - Rôle</legend>
              <label className="check-row">
                <input type="checkbox" checked={asClient} onChange={(e) => setAsClient(e.target.checked)} />
                <span><strong>Client</strong></span>
              </label>
              <label className="check-row">
                <input type="checkbox" checked={asPrestataire} onChange={(e) => setAsPrestataire(e.target.checked)} />
                <span><strong>Prestataire</strong></span>
              </label>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    if (!asClient && !asPrestataire) {
                      setError("Choisissez au moins un rôle : client ou prestataire.");
                      return;
                    }
                    setError(null);
                    if (asPrestataire) setStep(2);
                  }}
                >
                  Continuer
                </button>
              </div>
            </fieldset>
          )}

          {step === 2 && asPrestataire && (
            <fieldset className="role-fieldset">
              <legend>Etape 2 - Type</legend>
              <label className="check-row"><input type="radio" checked={prestataireType === "particulier"} onChange={() => setPrestataireType("particulier")} /><span><strong>Particulier</strong></span></label>
              <label className="check-row"><input type="radio" checked={prestataireType === "entreprise"} onChange={() => setPrestataireType("entreprise")} /><span><strong>Entreprise</strong></span></label>
            </fieldset>
          )}

          {(step === 2 || !asPrestataire) && (
            <>
              <label className="field"><span>Email</span><input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} required /></label>
              <label className="field"><span>Mot de passe</span><input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required minLength={8} /></label>
              <label className="field"><span>Confirmation</span><input type="password" value={form.passwordConfirm} onChange={(e) => setForm((f) => ({ ...f, passwordConfirm: e.target.value }))} required minLength={8} /></label>

              {asPrestataire && prestataireType === "particulier" && (
                <>
                  <label className="field"><span>Nom</span><input value={form.first_name} onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} required /></label>
                  <label className="field"><span>Postnom</span><input value={form.last_name} onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} required /></label>
                  <label className="field"><span>Prénom</span><input value={form.middle_name} onChange={(e) => setForm((f) => ({ ...f, middle_name: e.target.value }))} required /></label>
                  <label className="field"><span>Date de naissance</span><input type="date" value={form.birth_date} onChange={(e) => setForm((f) => ({ ...f, birth_date: e.target.value }))} required /></label>
                  <label className="field"><span>Adresse</span><input value={form.personal_address} onChange={(e) => setForm((f) => ({ ...f, personal_address: e.target.value }))} required /></label>
                  <label className="field"><span>Téléphone</span><input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} required /></label>
                  <label className="field">
                    <span>Pièce d'identité (photo)</span>
                    <input
                      type="file"
                      accept="image/*"
                      required
                      onChange={(e) => setIdentityDocument(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </>
              )}

              {asPrestataire && prestataireType === "entreprise" && (
                <>
                  <label className="field"><span>Nom entreprise</span><input value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} required /></label>
                  <label className="field"><span>Secteur</span><input value={form.company_sector} onChange={(e) => setForm((f) => ({ ...f, company_sector: e.target.value }))} required /></label>
                  <label className="field"><span>Adresse entreprise</span><input value={form.company_address} onChange={(e) => setForm((f) => ({ ...f, company_address: e.target.value }))} required /></label>
                  <label className="field">
                    <span>Capture RCCM</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      required
                      onChange={(e) => setRccmDocument(e.target.files?.[0] ?? null)}
                    />
                  </label>
                </>
              )}

              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>{loading ? "Création..." : "Créer mon compte"}</button>
            </>
          )}
        </form>

        <p className="auth-footer">Déjà inscrit ? <Link to="/login">Se connecter</Link></p>
      </div>
    </div>
  );
}
