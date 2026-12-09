// Carrusel accesible con scroll-snap: botones, pestañas con nombre, flechas del teclado y deslizamiento táctil.
// Cada diapositiva recibe "activo" para animar su contenido solo cuando se ve.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icono } from "./Iconos";

export default function Carrusel({ etiqueta, items, variante = "escena", pestanas = false, className = "" }) {
  const pista = useRef(null);
  const [activo, setActivo] = useState(0);
  const [visto, setVisto] = useState(() => new Set([0]));
  const [bordes, setBordes] = useState({ inicio: true, fin: false });
  const esRail = variante === "rail";

  // En el riel se ven varias tarjetas: las flechas dependen de la posición del scroll
  const medir = useCallback(() => {
    const r = pista.current;
    if (r) setBordes({ inicio: r.scrollLeft < 8, fin: r.scrollLeft + r.clientWidth > r.scrollWidth - 8 });
  }, []);
  useEffect(() => { medir(); window.addEventListener("resize", medir); return () => window.removeEventListener("resize", medir); }, [medir]);

  // La diapositiva más visible es la activa
  useEffect(() => {
    const raiz = pista.current;
    if (!raiz) return;
    const obs = new IntersectionObserver((entradas) => {
      entradas.forEach((e) => {
        if (e.isIntersecting && e.intersectionRatio >= 0.6) {
          const i = Number(e.target.dataset.i);
          setActivo(i);
          setVisto((v) => (v.has(i) ? v : new Set(v).add(i)));
        }
      });
    }, { root: raiz, threshold: [0.6] });
    raiz.querySelectorAll("[data-i]").forEach((n) => obs.observe(n));
    return () => obs.disconnect();
  }, [items.length]);

  const ir = useCallback((i) => {
    const raiz = pista.current;
    const n = Math.max(0, Math.min(items.length - 1, i));
    const destino = raiz?.querySelector(`[data-i="${n}"]`);
    if (!destino) return;
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    raiz.scrollTo({ left: destino.offsetLeft - raiz.offsetLeft - parseFloat(getComputedStyle(raiz).paddingLeft || 0),
      behavior: suave ? "smooth" : "auto" });
  }, [items.length]);

  const paso = (dir) => {
    if (!esRail) return ir(activo + dir);
    const r = pista.current;
    const tarjeta = r.querySelector("[data-i]");
    const suave = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    r.scrollBy({ left: dir * (tarjeta ? tarjeta.offsetWidth + 20 : r.clientWidth * 0.8), behavior: suave ? "smooth" : "auto" });
  };
  const teclado = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); paso(1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); paso(-1); }
  };
  const antDeshabilitado = esRail ? bordes.inicio : activo === 0;
  const sigDeshabilitado = esRail ? bordes.fin : activo === items.length - 1;

  return (
    <section className={`carrusel carrusel-${variante} ${className}`} aria-roledescription="carrusel" aria-label={etiqueta} onKeyDown={teclado}>
      {pestanas && (
        <div className="carrusel-pestanas" role="tablist" aria-label={`${etiqueta}: elegir diapositiva`}>
          {items.map((it, i) => (
            <button key={it.id} role="tab" aria-selected={i === activo} className={i === activo ? "on" : ""} onClick={() => ir(i)}>
              {it.pestana}
            </button>
          ))}
        </div>
      )}
      <div className="carrusel-pista" ref={pista} tabIndex={0} onScroll={esRail ? medir : undefined}>
        {items.map((it, i) => (
          <div key={it.id} data-i={i} className={`carrusel-item ${i === activo ? "es-activo" : ""}`}
            role="group" aria-roledescription="diapositiva" aria-label={`${i + 1} de ${items.length}: ${it.pestana || it.id}`}>
            {it.render(esRail ? visto.has(i) : i === activo)}
          </div>
        ))}
      </div>
      <div className="carrusel-controles">
        <button className="vidrio boton-redondo" onClick={() => paso(-1)} disabled={antDeshabilitado} aria-label="Anterior">
          <Icono nombre="izquierda" />
        </button>
        {!esRail && <span className="carrusel-indice" aria-hidden="true"><b>{String(activo + 1).padStart(2, "0")}</b> / {String(items.length).padStart(2, "0")}</span>}
        <button className="vidrio boton-redondo" onClick={() => paso(1)} disabled={sigDeshabilitado} aria-label="Siguiente">
          <Icono nombre="derecha" />
        </button>
      </div>
    </section>
  );
}
