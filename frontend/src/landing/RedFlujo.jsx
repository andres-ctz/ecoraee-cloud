// Red de centros como grafo dirigido: grosor = capacidad, relleno animado = flujo, halo dorado = corte mínimo.
// En pantallas angostas el grafo se dibuja de arriba hacia abajo para que quepa sin desplazamiento.
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Cifra } from "./Graficos";
import { fmt, reducido } from "./datos";

gsap.registerPlugin(useGSAP);
const COLUMNA = { ACOPIO: 0, REACONDICIONAMIENTO: 1, RECICLAJE: 1, DISPOSICION: 2, BENEFICIARIO: 2 };
// Horizontal (escritorio) y vertical (móvil): tamaño del lienzo, posición de cada nivel y medio nodo
const MODOS = {
  horizontal: { W: 1000, H: 600, niveles: [130, 500, 870], medio: 92 },
  vertical: { W: 600, H: 900, niveles: [90, 450, 810], medio: 34 },
};

function useAngosto() {
  const consulta = "(max-width: 640px)";
  const [angosto, setAngosto] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const cambio = () => setAngosto(m.matches);
    m.addEventListener("change", cambio);
    return () => m.removeEventListener("change", cambio);
  }, []);
  return angosto;
}

function disposicion(escenario, centros, modo) {
  const { W, H, niveles } = MODOS[modo];
  const tipo = Object.fromEntries((centros || []).map((c) => [c.nombre, c.tipo]));
  const nombres = [...new Set(escenario.aristas.flatMap((a) => [a.origen, a.destino]))];
  const entra = new Set(escenario.aristas.map((a) => a.destino));
  const nivel = (n) => COLUMNA[tipo[n]] ?? (entra.has(n) ? 2 : 0);
  const pos = {};
  [0, 1, 2].forEach((k) => {
    const lista = nombres.filter((n) => nivel(n) === k);
    lista.forEach((n, i) => {
      // En vertical cada nodo ocupa una celda igual del ancho; en horizontal se reparte con margen
      const reparto = modo === "vertical" ? ((i + 0.5) * W) / lista.length : ((i + 1) * H) / (lista.length + 1);
      pos[n] = modo === "vertical" ? { x: reparto, y: niveles[k], tipo: tipo[n] } : { x: niveles[k], y: reparto, tipo: tipo[n] };
    });
  });
  return pos;
}

function curva(p, q, modo) {
  const { medio } = MODOS[modo];
  if (modo === "vertical") {
    const y0 = p.y + medio, y1 = q.y - medio, my = (y0 + y1) / 2;
    return { d: `M${p.x} ${y0} C${p.x} ${my} ${q.x} ${my} ${q.x} ${y1}`, pts: [[p.x, y0], [p.x, my], [q.x, my], [q.x, y1]] };
  }
  const x0 = p.x + medio, x1 = q.x - medio, mx = (x0 + x1) / 2;
  return { d: `M${x0} ${p.y} C${mx} ${p.y} ${mx} ${q.y} ${x1} ${q.y}`, pts: [[x0, p.y], [mx, p.y], [mx, q.y], [x1, q.y]] };
}

// Punto de la curva de Bézier en t (las etiquetas van al 70 %, donde las aristas ya se separaron)
function enCurva(pts, t) {
  const u = 1 - t, k = [u ** 3, 3 * u * u * t, 3 * u * t * t, t ** 3];
  return [0, 1].map((e) => pts.reduce((s, p, i) => s + k[i] * p[e], 0));
}

export default function RedFlujo({ red, centros, detalle = false }) {
  const [sel, setSel] = useState(0);
  const ref = useRef(null);
  const modo = useAngosto() ? "vertical" : "horizontal";
  const { W, H } = MODOS[modo];
  const esc = red[sel];
  const base = red.find((e) => e.escenario === "Escenario base") || red[0];
  const pos = useMemo(() => (esc ? disposicion(esc, centros, modo) : {}), [esc, centros, modo]);
  const maxCap = Math.max(1, ...(esc?.aristas || []).map((a) => Number(a.capacidad)));

  useGSAP(() => {
    if (!esc || reducido()) return;
    gsap.from(".arista-flujo", { strokeWidth: 0, duration: 1.1, ease: "expo.out", stagger: 0.05 });
  }, { scope: ref, dependencies: [sel, modo], revertOnUpdate: true });

  // Etiquetas: cada una prueba varios puntos de su curva y toma el primero que no choca con otra ni con un nodo
  const etiquetas = useMemo(() => {
    if (!esc) return [];
    const { medio } = MODOS[modo];
    const nodos = Object.values(pos);
    const puestas = [];
    return esc.aristas.map((a) => {
      const p = pos[a.origen], q = pos[a.destino];
      if (!p || !q) return [0, 0];
      const { pts } = curva(p, q, modo);
      const libre = ([x, y]) =>
        puestas.every(([u, v]) => Math.abs(u - x) > 74 || Math.abs(v - y) > 32) &&
        nodos.every((n) => Math.abs(n.x - x) > medio + 38 || Math.abs(n.y - y) > 36);
      const opciones = [0.7, 0.5, 0.3, 0.82, 0.6, 0.4, 0.2].map((t) => enCurva(pts, t));
      const elegida = opciones.find(libre) || opciones[0];
      puestas.push(elegida);
      return elegida;
    });
  }, [esc, pos, modo]);

  if (!esc) return <p className="red-vacia">Aún no hay cálculos de flujo guardados en la base.</p>;
  const saturadas = esc.aristas.filter((a) => a.saturada);
  const corte = esc.aristas.filter((a) => a.en_corte_minimo);
  const delta = base && esc !== base ? ((Number(esc.flujo_maximo) - Number(base.flujo_maximo)) / Number(base.flujo_maximo)) * 100 : null;
  const unidad = esc.unidad === "KG" ? "kg/mes" : "unid./mes";

  return (
    <div className={`red red-${modo}`} ref={ref}>
      <aside className="red-panel">
        <div className="red-selector vidrio" role="tablist" aria-label="Escenarios de la red">
          {red.map((e, i) => (
            <button key={e.escenario} role="tab" aria-selected={i === sel} className={i === sel ? "on" : ""} onClick={() => setSel(i)}>
              {e.escenario}
            </button>
          ))}
        </div>
        <p className="red-desc">{esc.descripcion}</p>
        <p className="red-cifra"><Cifra valor={esc.flujo_maximo} activo key={sel} /><small>{unidad}</small></p>
        <p className="red-sub">
          es lo máximo que la red puede mover{delta !== null && (
            <>, <b className={delta >= 0 ? "sube" : "baja"}>{delta >= 0 ? "+" : ""}{fmt(delta)} %</b> frente al escenario base</>)}.
          {" "}{saturadas.length} de {esc.aristas.length} conexiones trabajan al límite, y las {corte.length} del corte mínimo suman
          exactamente ese valor: ampliarlas es lo único que sube el flujo.
        </p>
        <h4>Cuellos de botella</h4>
        <ul className="red-cuellos">
          {corte.map((a, i) => <li key={i}><span>{a.origen}</span><span aria-hidden="true">→</span><span>{a.destino}</span></li>)}
        </ul>
        <ul className="red-leyenda" aria-label="Leyenda">
          <li><i className="l-pista" />Capacidad</li><li><i className="l-flujo" />Flujo</li>
          <li><i className="l-sat" />Saturada</li><li><i className="l-corte" />Corte mínimo</li>
        </ul>
      </aside>

      <div className="red-lienzo" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} role="img"
          aria-label={`${esc.escenario}: flujo máximo ${fmt(esc.flujo_maximo)} ${unidad}; ${corte.length} conexiones forman el corte mínimo`}>
          {esc.aristas.map((a, i) => {
            const p = pos[a.origen], q = pos[a.destino];
            if (!p || !q) return null;
            const { d } = curva(p, q, modo);
            const ancho = 4 + (Number(a.capacidad) / maxCap) * 12;
            const anchoFlujo = Number(a.capacidad) ? ancho * (Number(a.flujo) / Number(a.capacidad)) : 0;
            return (
              <g key={i} className={`arista ${a.saturada ? "saturada" : ""} ${a.en_corte_minimo ? "en-corte" : ""}`}>
                {a.en_corte_minimo && <path d={d} className="arista-corte" strokeWidth={ancho + 12} />}
                <path d={d} className="arista-pista" strokeWidth={ancho} />
                {anchoFlujo > 0 && <path d={d} className="arista-flujo" strokeWidth={Math.max(2.5, anchoFlujo)} />}
              </g>
            );
          })}
          {/* Etiquetas en una capa propia, por encima de todas las conexiones */}
          {modo === "horizontal" && esc.aristas.map((a, i) => pos[a.origen] && pos[a.destino] && (
            <g key={`e${i}`} transform={`translate(${etiquetas[i][0]} ${etiquetas[i][1]})`}
              className={`arista-etiqueta ${a.saturada ? "saturada" : ""} ${a.en_corte_minimo ? "en-corte" : ""}`}>
              <rect x="-34" y="-14" width="68" height="28" rx="14" />
              <text textAnchor="middle" dy="5">{fmt(a.flujo)}/{fmt(a.capacidad)}</text>
            </g>
          ))}
        </svg>
        {Object.entries(pos).map(([nombre, p]) => (
          <div key={nombre} className={`nodo nodo-${(p.tipo || "").toLowerCase()}`}
            style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}>
            {nombre}
          </div>
        ))}
      </div>
      {(modo === "vertical" || detalle) && (
        <ul className={`red-aristas ${detalle ? "red-aristas-detalle" : ""}`} aria-label="Flujo por conexión">
          {esc.aristas.map((a, i) => (
            <li key={i} className={a.en_corte_minimo ? "en-corte" : ""}>
              <span className="ra-ruta">{a.origen} → {a.destino}</span>
              <b>{fmt(a.flujo)}/{fmt(a.capacidad)}</b>
              <small>{a.en_corte_minimo ? "Corte mínimo" : a.saturada ? "Saturada" : "Con holgura"}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
