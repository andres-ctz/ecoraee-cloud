import { useEffect, useState } from "react";
import { api } from "./api";
import { Cifra, Medidor, Waffle } from "./landing/Graficos";
import RedFlujo from "./landing/RedFlujo";
import { Cargando, Encabezado, Vacio, nombreEstado, num } from "./ui";

// Roles que pueden ejecutar el cálculo en la pestaña "Red de flujo"
const PUEDE_CALCULAR = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO", "COMITE_ARQUITECTURA"];
const DESTINOS = { REACONDICIONADO_ASIGNADO: "Reacondicionado y asignado", RECICLADO: "Reciclado", DISPOSICION: "Disposición controlada" };
// Sobre el campo verde (mismos tonos que la página principal)
const SOBRE_VERDE = { menta: "var(--menta)", oro: "var(--oro)", cobre: "#e08a52", hoja: "#d4f2df" };

// Barras horizontales sobre superficie blanca
function Barras({ filas, etiqueta, valor, detalle, tono }) {
  const max = Math.max(1, ...filas.map(valor));
  if (filas.length === 0) return <Vacio>Sin datos todavía.</Vacio>;
  return (
    <ul className="barras">
      {filas.map((x) => (
        <li key={etiqueta(x)}>
          <span className="barras-nombre">{etiqueta(x)}</span>
          <span className="barras-valor">{detalle(x)}</span>
          <span className="barras-pista"><i style={{ width: `${(100 * valor(x)) / max}%`, background: tono?.(x) }} /></span>
        </li>
      ))}
    </ul>
  );
}

// Uso de capacidad en celdas de tabla (cobre si pasa del 100 %)
function Uso({ pct }) {
  if (pct === null || pct === undefined) return <span className="tenue">—</span>;
  const n = Number(pct);
  return (
    <span className="uso">
      <span className="uso-pista"><i className={n > 100 ? "excedida" : n >= 85 ? "alta" : ""} style={{ width: `${Math.min(100, n)}%` }} /></span>
      <span className="uso-valor">{num(n, 1)} %</span>
    </span>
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
  const cabeza = (
    <Encabezado titulo="Indicadores">
      Estado de la red calculado en vivo desde la base: tratamiento, trazabilidad, carga de los centros y cuellos de botella.
    </Encabezado>
  );
  if (err) return <>{cabeza}<p className="aviso error" role="alert">{err}</p></>;
  if (!d || !det) return <>{cabeza}<Cargando filas={6} /></>;
  const t = det.tasas;
  const pesoTotal = det.por_categoria.reduce((s, x) => s + Number(x.peso_kg), 0);
  const centros = det.por_centro.map((c) => ({ nombre: c.centro, tipo: c.tipo }));

  return (
    <>
      {cabeza}

      <section className="campo-verde" aria-label="Resultados del ciclo">
        <article className="escena vidrio vidrio-oscuro">
          <div className="escena-texto">
            <h2>Rutas de tratamiento</h2>
            <p className="escena-cifra"><Cifra valor={t.reutilizacion_pct} /><small>% vuelve a usarse</small></p>
            <p>Sobre {num(t.base_equipos_clasificados)} equipos con clasificación técnica, según su cierre o, si no ha cerrado, su estado actual.</p>
          </div>
          <Waffle activo etiqueta={`Reutilización ${t.reutilizacion_pct}%, reciclaje ${t.reciclaje_pct}%, disposición ${t.disposicion_pct}%, pendiente ${t.pendiente_pct}%`}
            series={[
              { nombre: "Reutilización", pct: t.reutilizacion_pct, color: SOBRE_VERDE.menta },
              { nombre: "Reciclaje", pct: t.reciclaje_pct, color: SOBRE_VERDE.oro },
              { nombre: "Disposición", pct: t.disposicion_pct, color: SOBRE_VERDE.cobre },
              { nombre: "Sin ruta aún", pct: t.pendiente_pct, color: "rgba(255,255,255,.7)", contorno: true },
            ]} />
        </article>
        <article className="escena escena-angosta vidrio vidrio-oscuro">
          <div className="escena-texto">
            <h2>Trazabilidad cerrada</h2>
            <p className="escena-cifra"><Cifra valor={d.trazabilidad_cerrada} /><small> de {num(d.total_dispositivos)} equipos</small></p>
          </div>
          <Medidor activo pct={d.trazabilidad_cerrada_pct} pie="con destino final confirmado"
            etiqueta={`${d.trazabilidad_cerrada_pct}% de los equipos con trazabilidad cerrada`} />
        </article>
      </section>

      <div className="rejilla-paneles">
        <section className="superficie">
          <h2>Equipos por estado</h2>
          <p className="superficie-nota">{num(d.total_dispositivos)} equipos · {num(pesoTotal, 1)} kg registrados</p>
          <Barras filas={d.por_estado} etiqueta={(x) => nombreEstado(x.estado)} valor={(x) => x.cantidad}
            detalle={(x) => `${num(x.cantidad)} · ${num(x.peso_kg, 1)} kg`} />
        </section>
        <section className="superficie">
          <h2>Por categoría</h2>
          <p className="superficie-nota">Cantidad de equipos por tipo de dispositivo</p>
          <Barras filas={det.por_categoria} etiqueta={(x) => x.categoria} valor={(x) => x.cantidad}
            detalle={(x) => `${num(x.cantidad)} · ${num(x.peso_kg, 1)} kg`} />
        </section>
        <section className="superficie">
          <h2>Cierres por destino</h2>
          <p className="superficie-nota">Equipos con trazabilidad cerrada según su destino final</p>
          <Barras filas={det.por_destino} etiqueta={(x) => DESTINOS[x.tipo_destino] || x.tipo_destino} valor={(x) => x.cantidad}
            detalle={(x) => `${num(x.cantidad)} · ${num(x.peso_kg, 1)} kg`}
            tono={(x) => (x.tipo_destino === "DISPOSICION" ? "var(--cobre)" : x.tipo_destino === "RECICLADO" ? "var(--oro)" : "var(--verde)")} />
        </section>
      </div>

      <section className="superficie superficie-tabla">
        <h2>Carga por centro</h2>
        <p className="superficie-nota">Equipos que siguen en el centro sin cerrar su trazabilidad. Capacidad utilizada = peso actual / capacidad por periodo.</p>
        <div className="tabla-marco">
          <table className="tabla">
            <thead><tr><th>Centro</th><th>Tipo</th><th className="num">Equipos</th><th className="num">Peso actual</th><th className="num">Capacidad</th><th>Capacidad utilizada</th></tr></thead>
            <tbody>
              {det.por_centro.map((c) => (
                <tr key={c.id}>
                  <td>{c.centro}{!c.activo && <span className="chip chip-neutro">Inactivo</span>}</td>
                  <td className="tenue">{c.tipo[0] + c.tipo.slice(1).toLowerCase()}</td>
                  <td className="num">{num(c.cantidad)}</td>
                  <td className="num">{num(c.peso_kg, 1)} kg</td><td className="num">{num(c.capacidad_kg_periodo, 1)} kg</td>
                  <td><Uso pct={c.capacidad_utilizada_pct} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="superficie">
        <h2>Cuellos de botella</h2>
        <p className="superficie-nota">Último cálculo de flujo máximo de cada escenario. Las conexiones con halo dorado forman el corte mínimo.</p>
        {det.red.length > 0 ? <div className="red-incrustada"><RedFlujo red={det.red} centros={centros} detalle /></div>
          : <Vacio>Ningún escenario tiene un cálculo de flujo máximo todavía.</Vacio>}
        {det.escenarios_sin_calculo.length > 0 && (
          <p className="aviso nota">
            Sin cálculo: {det.escenarios_sin_calculo.map((e) => e.escenario).join(", ")}.{" "}
            {PUEDE_CALCULAR.includes(user.rol)
              ? "Ve a «Red de flujo» y pulsa «Calcular»."
              : "Pide a un coordinador o administrador que lo calcule en «Red de flujo»."}
          </p>
        )}
      </section>
    </>
  );
}
