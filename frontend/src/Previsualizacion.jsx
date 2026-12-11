// Previsualización de evidencias (fotos y PDF): antes de subir un archivo y al verlo o descargarlo.
import { useCallback, useEffect, useRef, useState } from "react";
import { api, apiBlob } from "./api";
import { Icono } from "./landing/Iconos";
import { Archivo } from "./ui";

const LIMITE_MB = 5;   // mismo límite que el backend (MAX_UPLOAD_MB)
const TIPOS = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const esPdf = (nombre = "", mime = "") => mime === "application/pdf" || nombre.toLowerCase().endsWith(".pdf");
export const tamano = (bytes) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

// URL temporal para mostrar un archivo elegido en el equipo; se libera al cambiarlo o al desmontar.
function useUrlLocal(file) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!file) { setUrl(null); return undefined; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

// Problema del archivo elegido según las mismas reglas del backend (o null si está bien)
export function problemaArchivo(file) {
  if (!file) return null;
  if (!TIPOS.includes(file.type)) return "Solo se permiten imágenes JPG, PNG, WEBP o PDF";
  if (file.size > LIMITE_MB * 1024 * 1024) return `El archivo pesa ${tamano(file.size)}; el máximo es ${LIMITE_MB} MB`;
  return null;
}

// El Escape cierra solo la ventana de arriba: no debe llegar a la hoja de detalle que hay detrás.
export const detenerEscape = (e) => { if (e.key === "Escape") e.stopPropagation(); };

// Visor modal: muestra la foto o el PDF y permite descargarlo o abrirlo en otra pestaña.
// archivo = { url, nombre, pdf, remoto }   (remoto: URL prefirmada de S3, no un blob local)
export function Visor({ archivo, onCerrar }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (archivo && d && !d.open) d.showModal();
    if (!archivo && d?.open) d.close();
  }, [archivo]);
  return (
    <dialog ref={ref} className="visor" onClose={onCerrar} onKeyDown={detenerEscape}
      onClick={(e) => e.target === ref.current && ref.current.close()}
      aria-label={archivo ? `Vista de ${archivo.nombre}` : "Vista de archivo"}>
      {archivo && (
        <div className="visor-caja">
          <header className="visor-cabeza">
            <Icono nombre={archivo.pdf ? "documento" : "ver"} size={20} />
            <b title={archivo.nombre}>{archivo.nombre}</b>
            <button className="boton-icono" onClick={() => ref.current.close()} aria-label="Cerrar vista"><Icono nombre="cerrar" size={20} /></button>
          </header>
          <div className="visor-cuerpo">
            {archivo.pdf
              ? <iframe title={archivo.nombre} src={archivo.url} />
              : <img alt={archivo.nombre} src={archivo.url} />}
          </div>
          <footer className="visor-pie">
            <a className="boton boton-primario boton-chico" href={archivo.url} download={archivo.nombre}
              {...(archivo.remoto ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
              <Icono nombre="descargar" size={18} />Descargar
            </a>
            <a className="boton boton-suave boton-chico" href={archivo.url} target="_blank" rel="noopener noreferrer">
              <Icono nombre="externo" size={18} />Abrir en pestaña nueva
            </a>
          </footer>
        </div>
      )}
    </dialog>
  );
}

// Abre una evidencia ya guardada: pide la URL de acceso (S3 prefirmada o ruta local con token).
export function useVerEvidencia() {
  const [vista, setVista] = useState(null);
  const [error, setError] = useState(null);
  const cerrar = useCallback(() => {
    setVista((v) => { if (v && !v.remoto) URL.revokeObjectURL(v.url); return null; });
  }, []);
  useEffect(() => () => cerrar(), [cerrar]);
  const abrir = useCallback(async (e) => {
    setError(null);
    try {
      const { url } = await api(`/evidencias/${e.id}/acceso`);
      const remoto = url.startsWith("http");
      setVista({ id: e.id, nombre: e.nombre_archivo, pdf: esPdf(e.nombre_archivo) || e.tipo === "DOCUMENTO",
        remoto, url: remoto ? url : await apiBlob(url) });
    } catch (err) { setError(err.message); }
  }, []);
  return { vista, abrir, cerrar, error };
}

// Elegir archivo con previsualización antes de subirlo: miniatura, nombre, tamaño y validación.
export function ArchivoConVista({ archivo, onArchivo, texto = "Elegir archivo" }) {
  const url = useUrlLocal(archivo);
  const [grande, setGrande] = useState(false);
  const problema = problemaArchivo(archivo);
  const pdf = archivo && esPdf(archivo.name, archivo.type);
  return (
    <div className="previa-subida">
      <Archivo texto={archivo ? "Cambiar archivo" : texto} onArchivo={onArchivo} />
      {archivo && url && (
        <div className={`previa ${problema ? "con-error" : ""}`}>
          <button type="button" className="previa-mini" onClick={() => setGrande(true)} aria-label={`Ver ${archivo.name} en grande`}>
            {pdf ? <span className="previa-pdf"><Icono nombre="documento" size={34} /><small>PDF</small></span> : <img alt="" src={url} />}
          </button>
          <div className="previa-datos">
            <b title={archivo.name}>{archivo.name}</b>
            <small>{pdf ? "Documento PDF" : "Imagen"} · {tamano(archivo.size)}</small>
            {problema && <small className="previa-error" role="alert">{problema}</small>}
            <span className="acciones-fila">
              <button type="button" className="boton boton-suave boton-chico" onClick={() => setGrande(true)}><Icono nombre="ver" size={18} />Ver</button>
              <button type="button" className="boton-icono" onClick={() => onArchivo(null)} aria-label="Quitar archivo"><Icono nombre="cerrar" size={18} /></button>
            </span>
          </div>
        </div>
      )}
      <Visor archivo={grande && url ? { url, nombre: archivo.name, pdf } : null} onCerrar={() => setGrande(false)} />
    </div>
  );
}
