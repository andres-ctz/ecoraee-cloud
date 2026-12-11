// Cliente mínimo de la API. El token vive en sessionStorage (se borra al cerrar la pestaña).
const BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
let token = sessionStorage.getItem("token");

export const getToken = () => token;
export function setToken(t) {
  token = t;
  if (t) sessionStorage.setItem("token", t);
  else sessionStorage.removeItem("token");
}

export async function api(path, { method = "GET", json, form, formData } = {}) {
  const headers = {};
  let body;
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json) { headers["Content-Type"] = "application/json"; body = JSON.stringify(json); }
  if (form) body = new URLSearchParams(form);
  if (formData) body = formData;   // multipart: el navegador define el Content-Type
  const res = await fetch(BASE + path, { method, headers, body });
  if (res.status === 401 && path !== "/auth/login") { setToken(null); window.location.reload(); }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const d = data?.detail;
    throw new Error(Array.isArray(d) ? d.map((x) => x.msg).join("; ") : d || `Error ${res.status}`);
  }
  return data;
}

// Descarga un archivo protegido (modo local) y devuelve una URL temporal para mostrarlo
export async function apiBlob(path) {
  const res = await fetch(BASE + path, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.detail || `Error ${res.status}`);
  }
  return URL.createObjectURL(await res.blob());
}
