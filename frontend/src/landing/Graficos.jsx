// Gráficos animados de la página principal (SVG + GSAP). Cada uno se anima cuando "activo" pasa a true.
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { fmt, reducido } from "./datos";

gsap.registerPlugin(useGSAP);
const EASE = "expo.out";

// Número que cuenta hasta su valor. Sin JS o con movimiento reducido muestra el valor final.
export function Cifra({ valor, dec = 0, activo = true, duracion = 1.6, className }) {
  const ref = useRef(null);
  useGSAP(() => {
    if (!activo || reducido()) { ref.current.textContent = fmt(valor, dec); return; }
    const o = { v: 0 };
    gsap.to(o, { v: Number(valor) || 0, duration: duracion, ease: EASE,
      onUpdate: () => { if (ref.current) ref.current.textContent = fmt(o.v, dec); } });
  }, { dependencies: [valor, activo], revertOnUpdate: true });
  return <span ref={ref} className={className}>{fmt(valor, dec)}</span>;
}

// Reparte 100 celdas según porcentajes (método del mayor residuo).
function celdas(series) {
  const base = series.map((s) => Math.floor(s.pct));
  let faltan = 100 - base.reduce((a, b) => a + b, 0);
  const orden = series.map((s, i) => [s.pct - Math.floor(s.pct), i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; faltan > 0 && k < orden.length; k++, faltan--) base[orden[k][1]]++;
  return series.flatMap((s, i) => Array(Math.max(0, base[i])).fill(s));
}

// Waffle 10×10: cada celda es 1 % de los equipos clasificados.
export function Waffle({ series, activo, etiqueta }) {
  const ref = useRef(null);
  useGSAP(() => {
    if (!activo || reducido()) return;
    gsap.from(".celda", { scale: 0.2, opacity: 0, transformOrigin: "50% 50%", duration: 0.7, ease: EASE,
      stagger: { each: 0.009, from: "start" } });
  }, { scope: ref, dependencies: [activo, series], revertOnUpdate: true });
  const lista = celdas(series);
  return (
    <figure className="graf graf-waffle" ref={ref}>
      <svg viewBox="0 0 232 232" role="img" aria-label={etiqueta}>
        {lista.map((s, i) => (
          <rect key={i} className={`celda ${s.contorno ? "celda-hueca" : ""}`} x={(i % 10) * 23 + 1} y={Math.floor(i / 10) * 23 + 1}
            width="20" height="20" rx="6" style={{ "--c": s.color }} />
        ))}
      </svg>
      <figcaption>
        <ul className="leyenda">
          {series.map((s) => (
            <li key={s.nombre}>
              <i className={s.contorno ? "hueca" : ""} style={{ "--c": s.color }} aria-hidden="true" />
              <span>{s.nombre}</span><b><Cifra valor={s.pct} dec={0} activo={activo} />%</b>
            </li>
          ))}
        </ul>
      </figcaption>
    </figure>
  );
}

// Medidor radial de 270°: porcentaje de un total.
export function Medidor({ pct, activo, etiqueta, pie }) {
  const ref = useRef(null);
  const v = Math.max(0, Math.min(100, Number(pct) || 0));
  useGSAP(() => {
    const arco = ref.current.querySelector(".medidor-valor");
    if (!activo || reducido()) { gsap.set(arco, { strokeDashoffset: 100 - v }); return; }
    gsap.fromTo(arco, { strokeDashoffset: 100 }, { strokeDashoffset: 100 - v, duration: 1.8, ease: EASE });
    gsap.from(".marca", { opacity: 0, duration: 0.5, stagger: 0.02, ease: "power2.out" });
  }, { scope: ref, dependencies: [activo, v], revertOnUpdate: true });
  // Arco de 270° abierto hacia abajo
  const r = 96, c = 120, a0 = 135, a1 = 405;
  const punto = (a) => [c + r * Math.cos((a * Math.PI) / 180), c + r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = punto(a0), [x1, y1] = punto(a1);
  const d = `M ${x0} ${y0} A ${r} ${r} 0 1 1 ${x1} ${y1}`;
  const marcas = Array.from({ length: 28 }, (_, i) => a0 + (i * 270) / 27);
  return (
    <figure className="graf graf-medidor" ref={ref}>
      <svg viewBox="0 0 240 240" role="img" aria-label={etiqueta}>
        {marcas.map((a, i) => {
          const rad = (a * Math.PI) / 180;
          return <line key={i} className="marca" x1={c + 112 * Math.cos(rad)} y1={c + 112 * Math.sin(rad)}
            x2={c + (i % 9 === 0 ? 122 : 117) * Math.cos(rad)} y2={c + (i % 9 === 0 ? 122 : 117) * Math.sin(rad)} />;
        })}
        <path d={d} className="medidor-pista" pathLength="100" />
        <path d={d} className="medidor-valor" pathLength="100" strokeDasharray="100 100" strokeDashoffset={100 - v} />
      </svg>
      <div className="medidor-centro">
        <b><Cifra valor={v} dec={1} activo={activo} /><small>%</small></b>
        {pie && <span>{pie}</span>}
      </div>
    </figure>
  );
}

// Columnas verticales con su porcentaje encima.
export function Columnas({ series, activo, etiqueta }) {
  const ref = useRef(null);
  const max = Math.max(1, ...series.map((s) => s.pct));
  useGSAP(() => {
    if (!activo || reducido()) return;
    gsap.from(".col-barra", { scaleY: 0, transformOrigin: "50% 100%", duration: 1.2, ease: EASE, stagger: 0.09 });
  }, { scope: ref, dependencies: [activo, series], revertOnUpdate: true });
  return (
    <figure className="graf graf-columnas" ref={ref} role="img" aria-label={etiqueta}>
      {series.map((s) => (
        <div className="col" key={s.nombre}>
          <b className="col-valor"><Cifra valor={s.pct} activo={activo} />%</b>
          <div className="col-pista"><div className="col-barra" style={{ height: `${(s.pct / max) * 100}%`, "--c": s.color }} /></div>
          <span className="col-nombre">{s.nombre}</span>
          <small>{fmt(s.cantidad)} equipos</small>
        </div>
      ))}
    </figure>
  );
}

// Barras horizontales con valor y unidad.
export function Barras({ series, activo, etiqueta, unidad = "" }) {
  const ref = useRef(null);
  const max = Math.max(1, ...series.map((s) => Number(s.valor)));
  useGSAP(() => {
    if (!activo || reducido()) return;
    gsap.from(".barra-relleno", { scaleX: 0, transformOrigin: "0% 50%", duration: 1.3, ease: EASE, stagger: 0.07 });
  }, { scope: ref, dependencies: [activo, series], revertOnUpdate: true });
  return (
    <figure className="graf graf-barras" ref={ref} role="img" aria-label={etiqueta}>
      {series.map((s) => (
        <div className="barra" key={s.nombre}>
          <span className="barra-nombre">{s.nombre}</span>
          <div className="barra-pista">
            <div className="barra-relleno" style={{ width: `${Math.max(1.5, (Number(s.valor) / max) * 100)}%`, "--c": s.color }} />
          </div>
          <b className="barra-valor"><Cifra valor={s.valor} dec={s.dec ?? 0} activo={activo} /> {unidad}</b>
        </div>
      ))}
    </figure>
  );
}
