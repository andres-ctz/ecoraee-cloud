// Anillo neofuturista: banda de nervaduras paramétricas que representa el ciclo de trazabilidad.
// Las cápsulas de vidrio sobre la banda muestran cuántos equipos hay hoy en cada etapa.
import { useMemo, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ETAPAS, conteoEtapa, reducido } from "./datos";
import { Cifra } from "./Graficos";

gsap.registerPlugin(useGSAP, ScrollTrigger);

const C = 500, R = 352;
const rad = (g) => (g * Math.PI) / 180;
// Paleta de materiales recuperados a lo largo del anillo: verde de placa → oro → cobre → verde
const TONOS = [[15, 122, 85], [64, 160, 110], [224, 179, 58], [200, 105, 47], [15, 122, 85]];
function tono(t) {
  const x = t * (TONOS.length - 1), i = Math.min(TONOS.length - 2, Math.floor(x)), f = x - i;
  const [a, b] = [TONOS[i], TONOS[i + 1]];
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(",")})`;
}

export function geometria() {
  const nervios = [], interior = [], exterior = [];
  for (let g = 0; g < 360; g += 2.5) {
    const w = 34 + 78 * (0.5 + 0.5 * Math.sin(rad(2 * g + 40)));     // ancho variable de la banda
    const giro = 9 * Math.sin(rad(g + 30));                          // torsión de cada nervio
    const r0 = R - w / 2, r1 = R + w / 2;
    const p0 = [C + r0 * Math.cos(rad(g)), C + r0 * Math.sin(rad(g))];
    const p1 = [C + r1 * Math.cos(rad(g + giro)), C + r1 * Math.sin(rad(g + giro))];
    const m = [C + R * Math.cos(rad(g + giro / 2 + 3)), C + R * Math.sin(rad(g + giro / 2 + 3))];
    nervios.push({ d: `M${p0[0].toFixed(1)} ${p0[1].toFixed(1)} Q${m[0].toFixed(1)} ${m[1].toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`,
      g, color: tono(g / 360), op: 0.42 + 0.5 * (0.5 + 0.5 * Math.sin(rad(2 * g + 40))) });
    interior.push(p0); exterior.push(p1);
  }
  const contorno = (pts) => "M" + pts.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L") + "Z";
  return { nervios, interior: contorno(interior), exterior: contorno(exterior) };
}

// Ángulos de las seis etapas (0° = derecha, sentido horario): de arriba hacia abajo por el lado derecho
const ANGULOS = [-112, -68, -24, 20, 64, 108];

export default function Anillo({ datos, listo }) {
  const ref = useRef(null);
  const geo = useMemo(geometria, []);

  useGSAP(() => {
    if (reducido()) return;
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.fromTo(".nervio", { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, stagger: { each: 0.004, from: "random" } })
      .from(".contorno", { opacity: 0, duration: 1.2 }, 0.3)
      .from(".capsula", { opacity: 0, y: 14, scale: 0.92, filter: "blur(6px)", duration: 0.9, stagger: 0.08 }, 0.5);
    gsap.to(".viajero", { rotation: 360, svgOrigin: `${C} ${C}`, duration: 26, ease: "none", repeat: -1 });
    gsap.to(".banda", { rotation: 48, svgOrigin: `${C} ${C}`, ease: "none",
      scrollTrigger: { trigger: ref.current, start: "top top", end: "bottom top", scrub: 0.6 } });
  }, { scope: ref });

  return (
    <div className="anillo" ref={ref}>
      <svg viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient id="brillo" cx="50%" cy="45%" r="55%">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="0.6" stopColor="#ffffff" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx={C} cy={C} r="300" fill="url(#brillo)" />
        <g className="banda">
          <path className="contorno" d={geo.exterior} />
          <path className="contorno" d={geo.interior} />
          {geo.nervios.map((n, i) => (
            <path key={i} className="nervio" d={n.d} stroke={n.color} strokeOpacity={n.op} pathLength="1" strokeDasharray="1 1" />
          ))}
        </g>
        <circle className="orbita" cx={C} cy={C} r="468" />
        <circle className="orbita orbita-interna" cx={C} cy={C} r="246" />
        <g className="viajero">
          <circle cx={C + 468} cy={C} r="11" className="viajero-halo" />
          <circle cx={C + 468} cy={C} r="5.5" className="viajero-punto" />
        </g>
      </svg>
      <ol className="capsulas" aria-label="Equipos por etapa del ciclo">
        {ETAPAS.map((e, i) => {
          const a = rad(ANGULOS[i]);
          return (
            <li key={e.id} className="capsula-pos" style={{ left: `${50 + 35.2 * Math.cos(a)}%`, top: `${50 + 35.2 * Math.sin(a)}%` }}>
              <div className="capsula vidrio">
                <b><Cifra valor={conteoEtapa(datos, e)} activo={listo} /></b>
                <span>{e.nombre}</span>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// Fragmento de la misma banda paramétrica, para fondos de sección (decorativo).
export function Banda({ desde = 0, hasta = 360, claro = false, className = "" }) {
  const geo = useMemo(geometria, []);
  const nervios = geo.nervios.filter((n) => n.g >= desde && n.g <= hasta);
  return (
    <svg className={`banda-fondo ${className}`} viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      {nervios.map((n, i) => (
        <path key={i} d={n.d} fill="none" strokeWidth="2.4" strokeLinecap="round"
          stroke={claro ? "#ffffff" : n.color} strokeOpacity={claro ? n.op * 0.32 : n.op} />
      ))}
    </svg>
  );
}
