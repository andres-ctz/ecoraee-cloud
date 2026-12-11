// Piezas compartidas del sistema interno, en el mismo lenguaje visual de la página principal.
import { useEffect, useState } from "react";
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
      <input type="file" accept={accept} onChange={(e) => { onArchivo(e.target.files[0] || null); e.target.value = ""; }} />
    </label>
  );
}

export const Vacio = ({ children }) => <p className="vacio">{children}</p>;
export const Cargando = ({ filas = 4 }) => (
  <div className="esqueleto" aria-busy="true" aria-label="Cargando">
    {Array.from({ length: filas }, (_, i) => <span key={i} />)}
  </div>
);

// Paginación en el navegador: divide una lista en páginas de `porPagina` elementos.
// La página vuelve a 1 cuando cambia `reinicio` (por ejemplo, el filtro activo).
export function usePaginado(lista, porPagina = 10, reinicio) {
  const [pagina, setPagina] = useState(1);
  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  useEffect(() => { setPagina(1); }, [reinicio]);
  const actual = Math.min(pagina, paginas);   // si la lista se acorta, no quedar en una página vacía
  const desde = (actual - 1) * porPagina;
  return { pagina: actual, paginas, total, desde, hasta: Math.min(desde + porPagina, total),
           items: lista.slice(desde, desde + porPagina), irA: setPagina };
}

// Números visibles: siempre la primera, la última y las vecinas de la actual; «…» en los saltos.
function numerosVisibles(pagina, paginas) {
  const set = new Set([1, paginas, pagina - 1, pagina, pagina + 1]);
  const nums = [...set].filter((n) => n >= 1 && n <= paginas).sort((a, b) => a - b);
  // Si el salto es de una sola página, se muestra ese número en lugar de «…»
  return nums.flatMap((n, i) => {
    const salto = i > 0 ? n - nums[i - 1] : 1;
    return salto === 2 ? [n - 1, n] : salto > 2 ? ["…", n] : [n];
  });
}

export function Paginacion({ p, nombre = "registros", onCambio }) {
  if (p.total === 0) return null;
  const ir = (n) => { p.irA(n); onCambio?.(n); };
  return (
    <nav className="paginacion" aria-label={`Páginas de ${nombre}`}>
      <span className="paginacion-resumen">{p.desde + 1}–{p.hasta} de {p.total} {nombre}</span>
      {p.paginas > 1 && (
        <span className="paginacion-botones">
          <button className="boton-icono" onClick={() => ir(p.pagina - 1)} disabled={p.pagina === 1} aria-label="Página anterior">
            <Icono nombre="izquierda" size={18} />
          </button>
          {numerosVisibles(p.pagina, p.paginas).map((n, i) => (n === "…"
            ? <span key={`s${i}`} className="paginacion-salto" aria-hidden="true">…</span>
            : <button key={n} className={`paginacion-num ${n === p.pagina ? "on" : ""}`} onClick={() => ir(n)}
                aria-label={`Página ${n}`} aria-current={n === p.pagina ? "page" : undefined}>{n}</button>))}
          <button className="boton-icono" onClick={() => ir(p.pagina + 1)} disabled={p.pagina === p.paginas} aria-label="Página siguiente">
            <Icono nombre="derecha" size={18} />
          </button>
        </span>
      )}
    </nav>
  );
}
