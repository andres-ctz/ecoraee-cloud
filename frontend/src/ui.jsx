// Piezas compartidas del sistema interno, en el mismo lenguaje visual de la página principal.
import { useState } from "react";
import { Icono } from "./landing/Iconos";
import { ETAPAS } from "./landing/datos";

export const fecha = (s) => (s ? new Date(s).toLocaleString("es-EC", { dateStyle: "medium", timeStyle: "short" }) : "—");
export const num = (n, dec = 0) =>
  Number(n ?? 0).toLocaleString("es-EC", { minimumFractionDigits: dec, maximumFractionDigits: dec });

export function useAccion() {
  const [msg, setMsg] = useState(null);
  const ejecutar = async (fn, okText) => {
    try { await fn(); setMsg({ ok: true, text: okText }); return true; }
    catch (e) { setMsg({ ok: false, text: e.message }); return false; }
  };
  return [msg, ejecutar];
}

export const Aviso = ({ msg }) => (msg?.text ? (
  <p className={`aviso ${msg.ok ? "ok" : "error"}`} role={msg.ok ? "status" : "alert"}>
    <Icono nombre={msg.ok ? "ok" : "alerta"} size={18} />{msg.text}
  </p>
) : null);

// Nombres legibles de los estados del ciclo (los códigos vienen de la base)
const NOMBRE_ESTADO = {
  REGISTRADO: "Registrado", RECOLECTADO: "Recolectado", EVALUADO: "Evaluado", REACONDICIONAMIENTO: "Reacondicionamiento",
  RECICLAJE: "Reciclaje", DISPOSICION: "Disposición", ASIGNADO: "Asignado", VALORIZADO: "Valorizado", CERRADO: "Cerrado",
};
export const nombreEstado = (e) => NOMBRE_ESTADO[e] || (e ? e[0] + e.slice(1).toLowerCase().replaceAll("_", " ") : "—");
// Código de la base en texto legible (NO_RECUPERABLE → No recuperable)
export const legible = (s) => (s ? s[0] + s.slice(1).toLowerCase().replaceAll("_", " ") : "—");
export const etapaDe = (estado) => ETAPAS.findIndex((x) => x.estados.includes(estado));

// Mini anillo de seis etapas: los arcos rellenos marcan cuánto avanzó el equipo en el ciclo.
export function Progreso({ estado, size = 18 }) {
  const i = etapaDe(estado);
  const r = 7, c = 9;
  return (
    <svg className="progreso" width={size} height={size} viewBox="0 0 18 18" aria-hidden="true" focusable="false">
      {ETAPAS.map((_, k) => {
        const a0 = ((k * 60 - 90 + 7) * Math.PI) / 180, a1 = (((k + 1) * 60 - 90 - 7) * Math.PI) / 180;
        return (
          <path key={k} d={`M${c + r * Math.cos(a0)} ${c + r * Math.sin(a0)} A${r} ${r} 0 0 1 ${c + r * Math.cos(a1)} ${c + r * Math.sin(a1)}`}
            className={k <= i ? "lleno" : ""} />
        );
      })}
    </svg>
  );
}

export function Estado({ estado }) {
  const i = etapaDe(estado);
  return (
    <span className={`chip-estado ${estado === "CERRADO" ? "cerrado" : ""}`} title={i >= 0 ? `Etapa ${i + 1} de 6: ${ETAPAS[i].nombre}` : undefined}>
      <Progreso estado={estado} />{nombreEstado(estado)}
    </span>
  );
}

export function Encabezado({ titulo, children, acciones }) {
  return (
    <div className="pagina-cabeza">
      <div>
        <h1>{titulo}</h1>
        {children && <p>{children}</p>}
      </div>
      {acciones && <div className="pagina-acciones">{acciones}</div>}
    </div>
  );
}

// Campo con etiqueta visible (la etiqueta envuelve al control)
export function Campo({ etiqueta, children, className = "" }) {
  return <label className={`campo ${className}`}><span>{etiqueta}</span>{children}</label>;
}

// Botón de archivo: el input real queda oculto pero accesible dentro de la etiqueta
export function Archivo({ texto = "Elegir archivo", onArchivo, nombre, accept = "image/jpeg,image/png,image/webp,application/pdf" }) {
  return (
    <label className="archivo boton boton-suave boton-chico">
      <Icono nombre="subir" size={18} />
      <span className="archivo-texto">{nombre || texto}</span>
      <input type="file" accept={accept} onChange={(e) => onArchivo(e.target.files[0] || null)} />
    </label>
  );
}

export const Vacio = ({ children }) => <p className="vacio">{children}</p>;
export const Cargando = ({ filas = 4 }) => (
  <div className="esqueleto" aria-busy="true" aria-label="Cargando">
    {Array.from({ length: filas }, (_, i) => <span key={i} />)}
  </div>
);
