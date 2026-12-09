// Red de centros como grafo dirigido: grosor = capacidad, relleno animado = flujo, dorado = corte mínimo.
import { useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Cifra } from "./Graficos";
import { fmt, reducido } from "./datos";

gsap.registerPlugin(useGSAP);
const COLUMNA = { ACOPIO: 0, REACONDICIONAMIENTO: 1, RECICLAJE: 1, DISPOSICION: 2, BENEFICIARIO: 2 };
const W = 1000, H = 560, XS = [150, 500, 850];

function disposicion(escenario, centros) {
  const tipo = Object.fromEntries((centros || []).map((c) => [c.nombre, c.tipo]));
  const nombres = [...new Set(escenario.aristas.flatMap((a) => [a.origen, a.destino]))];
  const entra = new Set(escenario.aristas.map((a) => a.destino));
  const col = (n) => COLUMNA[tipo[n]] ?? (entra.has(n) ? 2 : 0);
  const porCol = [0, 1, 2].map((k) => nombres.filter((n) => col(n) === k));
  const pos = {};
  porCol.forEach((lista, k) => lista.forEach((n, i) => { pos[n] = { x: XS[k], y: ((i + 1) * H) / (lista.length + 1), tipo: tipo[n] }; }));
  return pos;
}

export default function RedFlujo({ red, centros }) {
  const [sel, setSel] = useState(0);
  const ref = useRef(null);
  const esc = red[sel];
  const base = red.find((e) => e.escenario === "Escenario base") || red[0];
  const pos = useMemo(() => (esc ? disposicion(esc, centros) : {}), [esc, centros]);
  const maxCap = Math.max(1, ...(esc?.aristas || []).map((a) => Number(a.capacidad)));

  useGSAP(() => {
    if (!esc || reducido()) return;
    gsap.from(".arista-flujo", { strokeWidth: 0, duration: 1.1, ease: "expo.out", stagger: 0.05 });
    gsap.from(".nodo", { opacity: 0, duration: 0.6, ease: "expo.out", stagger: 0.04 });
  }, { scope: ref, dependencies: [sel], revertOnUpdate: true });

  if (!esc) return <p className="red-vacia">Aún no hay cálculos de flujo guardados en la base.</p>;
  const saturadas = esc.aristas.filter((a) => a.saturada);
  const corte = esc.aristas.filter((a) => a.en_corte_minimo);
  const delta = base && esc !== base ? ((Number(esc.flujo_maximo) - Number(base.flujo_maximo)) / Number(base.flujo_maximo)) * 100 : null;
  const unidad = esc.unidad === "KG" ? "kg/mes" : "unid./mes";

  return (
    <div className="red" ref={ref}>
      <div className="red-selector vidrio" role="tablist" aria-label="Escenarios de la red">
        {red.map((e, i) => (
          <button key={e.escenario} role="tab" aria-selected={i === sel} className={i === sel ? "on" : ""} onClick={() => setSel(i)}>
            {e.escenario}
          </button>
        ))}
      </div>

      <div className="red-cuerpo">
        <div className="red-desplazable" tabIndex={0} aria-label="Diagrama de la red (desplazable)">
        <div className="red-lienzo">
          <svg viewBox={`0 0 ${W} ${H}`} role="img"
            aria-label={`${esc.escenario}: flujo máximo ${fmt(esc.flujo_maximo)} ${unidad}; ${corte.length} conexiones forman el corte mínimo`}>
            {esc.aristas.map((a, i) => {
              const p = pos[a.origen], q = pos[a.destino];
              if (!p || !q) return null;
              const x0 = p.x + 92, x1 = q.x - 92, mx = (x0 + x1) / 2;
              const d = `M${x0} ${p.y} C${mx} ${p.y} ${mx} ${q.y} ${x1} ${q.y}`;
              const ancho = 4 + (Number(a.capacidad) / maxCap) * 12;
              const anchoFlujo = Number(a.capacidad) ? ancho * (Number(a.flujo) / Number(a.capacidad)) : 0;
              // Etiqueta al 70 % de la curva: ahí las aristas ya se separaron según su destino
              const t = 0.7, u = 1 - t;
              const etiquetaX = u ** 3 * x0 + 3 * u * u * t * mx + 3 * u * t * t * mx + t ** 3 * x1;
              const etiquetaY = (u ** 3 + 3 * u * u * t) * p.y + (3 * u * t * t + t ** 3) * q.y;
              return (
                <g key={i} className={`arista ${a.saturada ? "saturada" : ""} ${a.en_corte_minimo ? "en-corte" : ""}`}>
                  {a.en_corte_minimo && <path d={d} className="arista-corte" strokeWidth={ancho + 12} />}
                  <path d={d} className="arista-pista" strokeWidth={ancho} />
                  {anchoFlujo > 0 && <path d={d} className="arista-flujo" strokeWidth={Math.max(2.5, anchoFlujo)} />}
                  <g transform={`translate(${etiquetaX} ${etiquetaY})`} className="arista-etiqueta">
                    <rect x="-34" y="-14" width="68" height="28" rx="14" />
                    <text textAnchor="middle" dy="5">{fmt(a.flujo)}/{fmt(a.capacidad)}</text>
                  </g>
                </g>
              );
            })}
          </svg>
          {Object.entries(pos).map(([nombre, p]) => (
            <div key={nombre} className={`nodo vidrio nodo-${(p.tipo || "").toLowerCase()}`}
              style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / H) * 100}%` }}>
              {nombre}
            </div>
          ))}
        </div>
        </div>

        <aside className="red-panel">
          <p className="red-desc">{esc.descripcion}</p>
          <p className="red-cifra"><Cifra valor={esc.flujo_maximo} activo key={sel} /><small>{unidad}</small></p>
          <p className="red-sub">flujo máximo que la red puede mover{delta !== null && (
            <> · <b className={delta >= 0 ? "sube" : "baja"}>{delta >= 0 ? "+" : ""}{fmt(delta)} %</b> frente al escenario base</>)}
          </p>
          <dl className="red-datos">
            <div><dt>Conexiones saturadas</dt><dd>{saturadas.length} de {esc.aristas.length}</dd></div>
            <div><dt>Corte mínimo</dt><dd>{fmt(corte.reduce((s, a) => s + Number(a.capacidad), 0))} {unidad}</dd></div>
          </dl>
          <h4>Cuellos de botella</h4>
          <ul className="red-cuellos">
            {corte.map((a, i) => <li key={i}><span>{a.origen}</span><span aria-hidden="true">→</span><span>{a.destino}</span></li>)}
          </ul>
          <ul className="red-leyenda" aria-label="Leyenda">
            <li><i className="l-pista" />Capacidad</li><li><i className="l-flujo" />Flujo</li>
            <li><i className="l-sat" />Saturada</li><li><i className="l-corte" />Corte mínimo</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
