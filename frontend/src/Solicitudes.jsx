// Solicitudes de recolección o entrega de lotes (caso de uso 6.2, regla RN-09).
// El generador pide que recojan su lote o avisa que lo lleva a un acopio; el centro lo programa.
import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Icono } from "./landing/Iconos";
import { Aviso, Campo, Cargando, Encabezado, Paginacion, Vacio, fecha, num, useAccion, usePaginado } from "./ui";

const ESTADOS = [
  ["", "Todas"], ["PENDIENTE", "Pendientes"], ["PROGRAMADA", "Programadas"], ["RECIBIDA", "Recibidas"], ["CANCELADA", "Canceladas"],
];
const CHIP = { PENDIENTE: "chip-oro", PROGRAMADA: "chip-contorno", RECIBIDA: "chip-verde", CANCELADA: "chip-neutro" };
const NOMBRE = { PENDIENTE: "Pendiente", PROGRAMADA: "Programada", RECIBIDA: "Recibida", CANCELADA: "Cancelada" };
const TIPOS = [
  ["RECOLECCION", "Recolección", "El centro pasa a recoger el lote"],
  ["ENTREGA", "Entrega", "Llevo el lote al centro de acopio"],
];
const PUEDE_CREAR = ["GENERADOR", "ADMINISTRADOR"];
const PUEDE_PROGRAMAR = ["OPERADOR_CENTRO", "COORDINADOR_LOGISTICO", "ADMINISTRADOR"];
const PUEDE_CANCELAR = ["GENERADOR", ...PUEDE_PROGRAMAR];
const ACTIVA = ["PENDIENTE", "PROGRAMADA"];

// datetime-local trabaja en hora local sin zona: «AAAA-MM-DDTHH:MM»
const local = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const vacia = { lote_id: "", tipo: "RECOLECCION", centro_destino_id: "", observaciones: "" };

export default function Solicitudes({ user }) {
  const [lista, setLista] = useState(null);
  const [estado, setEstado] = useState("");
  const [lotes, setLotes] = useState([]);
  const [acopios, setAcopios] = useState([]);
  const [form, setForm] = useState(vacia);
  const [edicion, setEdicion] = useState(null); // { id, modo: "programar" | "cancelar", valor }
  const [msg, ejecutar] = useAccion();
  const crea = PUEDE_CREAR.includes(user.rol);

  // Se traen todas y se filtran aquí: así también se sabe qué lotes ya tienen una solicitud activa
  const cargar = () => api("/solicitudes").then(setLista);
  useEffect(() => { cargar(); }, []);
  useEffect(() => {
    if (!crea) return;
    api("/lotes").then(setLotes);
    api("/catalogos/centros").then((c) => setAcopios(c.filter((x) => x.tipo === "ACOPIO" && x.activo !== false)));
  }, [crea]);

  // Lotes que todavía admiten una solicitud: sin recibir y sin otra solicitud activa (RN-09)
  const ocupados = new Set((lista || []).filter((s) => ACTIVA.includes(s.estado)).map((s) => s.lote_id));
  const disponibles = lotes.filter((l) => !l.recibido && !ocupados.has(l.id));
  const visibles = (lista || []).filter((s) => !estado || s.estado === estado);
  // De 10 en 10; al cambiar el filtro se vuelve a la primera página
  const pag = usePaginado(visibles, 10, estado);
  const tablaRef = useRef(null);
  const alCambiarPagina = () => { setEdicion(null); tablaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }); };

  const cambiar = (k, v) => setForm({ ...form, [k]: v });
  const crear = (e) => {
    e.preventDefault();
    ejecutar(async () => {
      await api("/solicitudes", { method: "POST", json: {
        lote_id: Number(form.lote_id), tipo: form.tipo, centro_destino_id: Number(form.centro_destino_id),
        observaciones: form.observaciones.trim() || null,
      } });
      setForm(vacia); cargar();
    }, form.tipo === "RECOLECCION" ? "Solicitud enviada: el centro te confirmará la fecha de recolección" : "Entrega registrada: el centro te confirmará la fecha");
  };

  const abrir = (s, modo) => setEdicion({
    id: s.id, modo,
    valor: modo === "programar" ? local(s.fecha_programada ? new Date(s.fecha_programada) : new Date(Date.now() + 86400000)) : "",
  });
  const confirmar = (s) => ejecutar(async () => {
    if (edicion.modo === "programar") {
      await api(`/solicitudes/${s.id}/programar`, { method: "POST", json: { fecha_programada: new Date(edicion.valor).toISOString() } });
    } else {
      await api(`/solicitudes/${s.id}/cancelar`, { method: "POST", json: { motivo: edicion.valor.trim() || null } });
    }
    setEdicion(null); cargar();
  }, edicion.modo === "programar" ? `Solicitud ${s.id} programada` : `Solicitud ${s.id} cancelada`);

  const loteElegido = lotes.find((l) => String(l.id) === String(form.lote_id));
  return (
    <>
      <Encabezado titulo="Solicitudes" acciones={
        <Campo etiqueta="Mostrar" className="campo-linea">
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            {ESTADOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
          </select>
        </Campo>
      }>
        {user.rol === "GENERADOR"
          ? "Pide que recojan tus lotes o avisa que los llevarás a un centro de acopio. El centro confirma la fecha."
          : "Recolecciones y entregas pedidas por los generadores. Programa la fecha; al recibir el lote, la solicitud se cierra sola."}
      </Encabezado>

      {crea && (
        <form className="superficie" onSubmit={crear}>
          <h2>Nueva solicitud</h2>
          <fieldset className="segmento">
            <legend className="sr">Tipo de solicitud</legend>
            {TIPOS.map(([v, n, d]) => (
              <label key={v} className={form.tipo === v ? "on" : ""}>
                <input type="radio" name="tipo" value={v} checked={form.tipo === v} onChange={() => cambiar("tipo", v)} />
                <Icono nombre={v === "RECOLECCION" ? "camion" : "ACOPIO"} size={22} />
                <span><b>{n}</b><small>{d}</small></span>
              </label>
            ))}
          </fieldset>
          <div className="rejilla-campos">
            <Campo etiqueta="Lote">
              <select required value={form.lote_id} onChange={(e) => cambiar("lote_id", e.target.value)}>
                <option value="">{disponibles.length ? "Elige un lote…" : "No hay lotes sin solicitud"}</option>
                {disponibles.map((l) => <option key={l.id} value={l.id}>{l.codigo} · {l.cantidad_dispositivos} equipo(s)</option>)}
              </select>
            </Campo>
            <Campo etiqueta={form.tipo === "RECOLECCION" ? "Centro que recoge" : "Centro donde entregas"}>
              <select required value={form.centro_destino_id} onChange={(e) => cambiar("centro_destino_id", e.target.value)}>
                <option value="">Elige un centro de acopio…</option>
                {acopios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Observaciones (opcional)">
              <input maxLength={500} value={form.observaciones} placeholder="Horario, punto de retiro, acceso…"
                onChange={(e) => cambiar("observaciones", e.target.value)} />
            </Campo>
          </div>
          <div className="fila fila-fin">
            {loteElegido && <span className="resumen-sel">{loteElegido.codigo} · {loteElegido.cantidad_dispositivos} equipo(s)</span>}
            <button className="boton boton-primario boton-chico" disabled={!form.lote_id || !form.centro_destino_id}>
              <Icono nombre={form.tipo === "RECOLECCION" ? "camion" : "flecha"} size={18} />
              {form.tipo === "RECOLECCION" ? "Solicitar recolección" : "Registrar entrega"}
            </button>
          </div>
        </form>
      )}

      <Aviso msg={msg} />
      <section className="superficie superficie-tabla" ref={tablaRef}>
        {!lista ? <Cargando /> : visibles.length === 0 ? (
          <Vacio>{estado ? "No hay solicitudes en ese estado." : crea ? "Aún no hay solicitudes. Crea la primera arriba." : "Aún no hay solicitudes de los generadores."}</Vacio>
        ) : (
          <div className="tabla-marco">
            <table className="tabla tabla-solicitudes">
              <thead><tr>
                <th>#</th><th>Lote</th><th>Tipo</th><th>Centro de acopio</th><th>Estado</th><th>Fecha acordada</th>
                <th><span className="sr">Acciones</span></th>
              </tr></thead>
              <tbody>
                {pag.items.map((s) => {
                  const enEdicion = edicion?.id === s.id;
                  const activa = ACTIVA.includes(s.estado);
                  return (
                    <tr key={s.id}>
                      <td className="num">{s.id}</td>
                      <td>
                        <b className="mono">{s.lote}</b>
                        <small className="sol-detalle">
                          {s.equipos} equipo(s) · {num(s.peso_kg, 2)} kg
                          {user.rol !== "GENERADOR" && <> · {s.organizacion}</>}
                        </small>
                        {s.observaciones && <small className="sol-nota">{s.observaciones}</small>}
                      </td>
                      <td>{s.tipo === "RECOLECCION" ? "Recolección" : "Entrega"}</td>
                      <td>{s.centro_destino}</td>
                      <td><span className={`chip ${CHIP[s.estado]}`}>{NOMBRE[s.estado]}</span></td>
                      <td className={s.fecha_programada ? "" : "tenue"}>
                        {s.fecha_programada ? fecha(s.fecha_programada) : `Pedida el ${fecha(s.creada_en)}`}
                      </td>
                      <td>
                        {enEdicion ? (
                          <span className="acciones-fila sol-edicion">
                            {edicion.modo === "programar" ? (
                              <input type="datetime-local" aria-label="Fecha y hora acordadas" min={local(new Date())} required
                                value={edicion.valor} onChange={(e) => setEdicion({ ...edicion, valor: e.target.value })} />
                            ) : (
                              <input aria-label="Motivo de la cancelación" placeholder="Motivo (opcional)" maxLength={300}
                                value={edicion.valor} onChange={(e) => setEdicion({ ...edicion, valor: e.target.value })} />
                            )}
                            <button className={`boton boton-chico ${edicion.modo === "programar" ? "boton-primario" : "boton-peligro"}`}
                              disabled={edicion.modo === "programar" && !edicion.valor} onClick={() => confirmar(s)}>
                              {edicion.modo === "programar" ? "Confirmar" : "Cancelar solicitud"}
                            </button>
                            <button className="boton-icono" onClick={() => setEdicion(null)} aria-label="Cerrar sin cambios">
                              <Icono nombre="cerrar" size={18} />
                            </button>
                          </span>
                        ) : activa && (
                          <span className="acciones-fila">
                            {PUEDE_PROGRAMAR.includes(user.rol) && (
                              <button className="boton boton-suave boton-chico" onClick={() => abrir(s, "programar")}>
                                <Icono nombre="calendario" size={18} />{s.estado === "PROGRAMADA" ? "Reprogramar" : "Programar"}
                              </button>
                            )}
                            {PUEDE_CANCELAR.includes(user.rol) && (
                              <button className="boton boton-peligro boton-chico" onClick={() => abrir(s, "cancelar")}>Cancelar</button>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {lista && <Paginacion p={pag} nombre="solicitudes" onCambio={alCambiarPagina} />}
      </section>
    </>
  );
}
