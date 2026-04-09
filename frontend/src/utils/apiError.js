/** Extrait un message lisible depuis une erreur Axios / DRF. */
export function getApiError(error) {
  const d = error.response?.data;
  if (typeof d === "string") return d;
  if (d?.detail) {
    return typeof d.detail === "string" ? d.detail : JSON.stringify(d.detail);
  }
  if (d?.images) {
    const im = d.images;
    return Array.isArray(im) ? im[0] : String(im);
  }
  if (d && typeof d === "object") {
    for (const v of Object.values(d)) {
      if (Array.isArray(v) && v.length && typeof v[0] === "string") return v[0];
      if (typeof v === "string") return v;
    }
  }
  return error.message || "Une erreur est survenue.";
}
