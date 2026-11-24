import { useEffect, useState } from "react";
import { api } from "./api";

// Roles que pueden ejecutar el cálculo en la pestaña "Red de flujo"
const PUEDE_CALCULAR = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO", "COMITE_ARQUITECTURA"];
const DESTINOS = { REACONDICIONADO_ASIGNADO: "Reacondicionado y asignado", RECICLADO: "Reciclado", DISPOSICION: "Disposición controlada" };
const kg = (x) => `${Number(x).toFixed(1)} kg`;
const fecha = (s) => (s ? new Date(s).toLocaleString() : "—");

// Barras horizontales con el estilo existente (.barra)
function Barras({ filas, etiqueta, valor, detalle }) {
  const max = Math.max(1, ...filas.map(valor));
  return filas.map((x) => (
    <div className="barra" key={etiqueta(x)}>
      <span>{etiqueta(x)}</span>
      <div><i style={{ width: `${(100 * valor(x)) / max}%` }} /></div>
      <em>{detalle(x)}</em>
    </div>
  ));
}

// Barra pequeña de porcentaje para celdas de tabla (en rojo si pasa del 100 %)
function Uso({ pct }) {
  if (pct === null || pct === undefined) return "—";
  const n = Number(pct);
  return (
    <div className="uso">
      <div><i className={n > 100 ? "excedida" : ""} style={{ width: `${Math.min(100, n)}%` }} /></div>
      <span>{n.toFixed(1)}%</span>
    </div>
  );
}

// Dibujo del grafo: columnas por nivel (distancia más larga desde las fuentes); el corte mínimo se resalta.
function Grafo({ aristas }) {
  const nodos = [...new Set(aristas.flatMap((a) => [a.origen, a.destino]))];
  const nivel = Object.fromEntries(nodos.map((n) => [n, 0]));
  for (let i = 0; i < nodos.length; i++) {
    aristas.forEach((a) => { nivel[a.destino] = Math.max(nivel[a.destino], Math.min(nivel[a.origen] + 1, nodos.length)); });
  }
  const columnas = [];
  nodos.forEach((n) => (columnas[nivel[n]] ||= []).push(n));
  const cols = columnas.filter(Boolean);
  const ancho = 760, alto = Math.max(...cols.map((c) => c.length)) * 95 + 30;
  const pos = {};
  cols.forEach((c, i) => c.forEach((n, j) => {
    pos[n] = { x: cols.length === 1 ? ancho / 2 : 90 + (i * (ancho - 180)) / (cols.length - 1), y: ((j + 0.5) * alto) / c.length };
  }));
  const corto = (s) => (s.length > 24 ? `${s.slice(0, 23)}…` : s);
  return (
    <svg className="grafo" viewBox={`0 0 ${ancho} ${alto}`} role="img" aria-label="Red de flujo del último cálculo">
      <defs>
        <marker id="flecha" viewBox="0 0 10 10" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" /></marker>
      </defs>
      {aristas.map((a, i) => {
        const p = pos[a.origen], q = pos[a.destino];
        const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, r = 14;
        return (
          <g key={i} className={a.en_corte_minimo ? "corte" : a.saturada ? "saturada" : ""}>
            <line x1={p.x + (dx * r) / l} y1={p.y + (dy * r) / l} x2={q.x - (dx * r) / l} y2={q.y - (dy * r) / l} markerEnd="url(#flecha)" />
            <text x={(p.x + q.x) / 2} y={(p.y + q.y) / 2 - 6} textAnchor="middle">{Number(a.flujo)}/{Number(a.capacidad)}</text>
          </g>
        );
      })}
      {nodos.map((n) => (
        <g key={n} className="nodo">
          <circle cx={pos[n].x} cy={pos[n].y} r="12" />
          <text x={pos[n].x} y={pos[n].y + 28} textAnchor="middle"><title>{n}</title>{corto(n)}</text>
        </g>
      ))}
    </svg>
  );
}

function CuellosDeBotella({ red, sinCalculo, user }) {
  const opciones = [...red, ...sinCalculo].sort((a, b) => a.escenario_id - b.escenario_id);
  const [sel, setSel] = useState(opciones[0]?.escenario_id ?? "");
  if (opciones.length === 0) return <p>No hay escenarios de red registrados.</p>;
  const esc = red.find((e) => e.escenario_id === Number(sel));
  const corte = esc ? esc.aristas.filter((a) => a.en_corte_minimo) : [];
  return (
    <>
      <div className="fila">
        <select value={sel} onChange={(e) => setSel(e.target.value)}>
          {opciones.map((e) => <option key={e.escenario_id} value={e.escenario_id}>{e.escenario}</option>)}
        </select>
      </div>
      {!esc ? (
        <p className="error">
          Este escenario todavía no tiene un cálculo de flujo máximo.{" "}
          {PUEDE_CALCULAR.includes(user.rol)
            ? "Ve a la pestaña «Red de flujo» y pulsa «Calcular»."
            : "Pide a un coordinador o administrador que lo calcule en la pestaña «Red de flujo»."}
        </p>
      ) : (
        <div className="panel">
          <h3>{esc.escenario}: flujo máximo {Number(esc.flujo_maximo)} {esc.unidad} = corte mínimo {Number(esc.capacidad_corte_minimo)}</h3>
          <p>Último cálculo: {fecha(esc.ejecutado_en)}. Cuellos de botella (aristas del corte mínimo): {corte.map((a) => `${a.origen} → ${a.destino}`).join("; ") || "ninguno"}.</p>
          <Grafo aristas={esc.aristas} />
          <p><small>Cada arista muestra flujo/capacidad. Resaltadas: corte mínimo; punteadas: saturadas fuera del corte.</small></p>
          <table>
            <thead><tr><th>Origen</th><th>Destino</th><th>Capacidad</th><th>Flujo</th><th>Uso</th><th>Saturada</th><th>Corte mínimo</th></tr></thead>
            <tbody>
              {esc.aristas.map((a, i) => (
                <tr key={i} className={a.en_corte_minimo ? "corte" : ""} style={{ cursor: "default" }}>
                  <td>{a.origen}</td><td>{a.destino}</td><td>{Number(a.capacidad)}</td><td>{Number(a.flujo)}</td>
                  <td><Uso pct={a.uso_pct} /></td><td>{a.saturada ? "Sí" : "No"}</td><td>{a.en_corte_minimo ? "Sí" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function Indicadores({ user }) {
  const [d, setD] = useState(null);
  const [det, setDet] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    Promise.all([api("/indicadores/resumen"), api("/indicadores/detalle")])
      .then(([r, x]) => { setD(r); setDet(x); })
      .catch((e) => setErr(e.message));
  }, []);
  if (err) return <p className="error">{err}</p>;
  if (!d || !det) return <p>Cargando…</p>;
  const t = det.tasas;
  const pesoTotal = det.por_categoria.reduce((s, x) => s + Number(x.peso_kg), 0);
  return (
    <>
      <div className="cards">
        <div className="card"><b>{d.total_dispositivos}</b>Dispositivos</div>
        <div className="card"><b>{pesoTotal.toFixed(1)}</b>kg registrados</div>
        <div className="card"><b>{d.trazabilidad_cerrada}</b>Trazabilidad cerrada</div>
        <div className="card"><b>{d.trazabilidad_cerrada_pct}%</b>Con trazabilidad completa</div>
        <div className="card"><b>{t.reutilizacion_pct}%</b>Reutilizados / reacondicionados</div>
        <div className="card"><b>{t.reciclaje_pct}%</b>Reciclados</div>
      </div>

      <h3>Dispositivos por estado</h3>
      <Barras filas={d.por_estado} etiqueta={(x) => x.estado} valor={(x) => x.cantidad}
              detalle={(x) => `${x.cantidad} · ${kg(x.peso_kg)}`} />

      <h3>Por categoría de dispositivo</h3>
      <Barras filas={det.por_categoria} etiqueta={(x) => x.categoria} valor={(x) => x.cantidad}
              detalle={(x) => `${x.cantidad} · ${kg(x.peso_kg)}`} />

      <h3>Tasas de tratamiento</h3>
      <p><small>Sobre {t.base_equipos_clasificados} equipos con clasificación técnica. Ruta según el cierre de trazabilidad o, si no ha cerrado, según su estado actual.</small></p>
      <Barras
        filas={[
          { k: "Reutilizados / reacondicionados", n: t.reutilizados_reacondicionados, p: t.reutilizacion_pct },
          { k: "Reciclados", n: t.reciclados, p: t.reciclaje_pct },
          { k: "En disposición", n: t.en_disposicion, p: t.disposicion_pct },
          { k: "Pendientes de ruta", n: t.pendientes, p: t.pendiente_pct },
        ]}
        etiqueta={(x) => x.k} valor={(x) => x.p} detalle={(x) => `${x.p}% · ${x.n} equipos`} />

      <h3>Cierres por tipo de destino</h3>
      <Barras filas={det.por_destino} etiqueta={(x) => DESTINOS[x.tipo_destino] || x.tipo_destino} valor={(x) => x.cantidad}
              detalle={(x) => `${x.cantidad} · ${kg(x.peso_kg)}`} />

      <h3>Carga por centro</h3>
      <p><small>Equipos ubicados en el centro que aún no cierran su trazabilidad. Capacidad utilizada = peso actual / capacidad por periodo.</small></p>
      <table>
        <thead><tr><th>Centro</th><th>Tipo</th><th>Equipos</th><th>Peso actual</th><th>Capacidad</th><th>Capacidad utilizada</th></tr></thead>
        <tbody>
          {det.por_centro.map((c) => (
            <tr key={c.id} style={{ cursor: "default" }}>
              <td>{c.centro}{!c.activo && <small> (inactivo)</small>}</td><td>{c.tipo}</td><td>{c.cantidad}</td>
              <td>{kg(c.peso_kg)}</td><td>{kg(c.capacidad_kg_periodo)}</td><td><Uso pct={c.capacidad_utilizada_pct} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <h3>Cuellos de botella</h3>
      <CuellosDeBotella red={det.red} sinCalculo={det.escenarios_sin_calculo} user={user} />
    </>
  );
}
