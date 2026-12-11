import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { Icono } from "./landing/Iconos";
import { ArchivoConVista, Visor, detenerEscape, problemaArchivo, useVerEvidencia } from "./Previsualizacion";
import { Aviso, Campo, Encabezado, Estado, Vacio, fecha, num, useAccion } from "./ui";

const PROPOSITOS = { TECNICO_EVALUADOR: ["EVALUACION"], OPERADOR_CENTRO: ["RECEPCION"], COORDINADOR_LOGISTICO: ["CIERRE"], ADMINISTRADOR: ["RECEPCION", "EVALUACION", "CIERRE"] };
const NOMBRE_PROPOSITO = { RECEPCION: "Recepción", EVALUACION: "Evaluación", CIERRE: "Cierre", TRANSFERENCIA: "Transferencia" };
const DESTINO = { ASIGNADO: "BENEFICIARIO", VALORIZADO: "RECICLAJE", DISPOSICION: "DISPOSICION" };

export function Evidencias({ dispositivoId, user, onCambio }) {
  const [lista, setLista] = useState([]);
  const [archivo, setArchivo] = useState(null);
  const [prop, setProp] = useState("");
  const { vista, abrir, cerrar, error } = useVerEvidencia();
  const [msg, ejecutar] = useAccion();
  const permitidos = PROPOSITOS[user.rol] || [];
  const cargar = useCallback(() => api(`/dispositivos/${dispositivoId}/evidencias`).then(setLista), [dispositivoId]);
  useEffect(() => { cerrar(); cargar(); }, [cargar, cerrar]);
  const subir = () => ejecutar(async () => {
    const f = new FormData();
    f.append("archivo", archivo); f.append("proposito", prop || permitidos[0]); f.append("dispositivo_id", dispositivoId);
    await api("/evidencias", { method: "POST", formData: f });
    setArchivo(null); cargar(); onCambio?.();
  }, "Evidencia subida");
  const eliminar = (e) => window.confirm(`¿Eliminar «${e.nombre_archivo}»?`) && ejecutar(async () => {
    await api(`/evidencias/${e.id}`, { method: "DELETE" }); cerrar(); cargar(); onCambio?.();
  }, "Evidencia eliminada");
  return (
    <section className="bloque">
      <h3>Evidencias</h3>
      {lista.length === 0 ? <Vacio>Este equipo aún no tiene evidencias. Las fotos o actas que se suban aquí respaldan cada etapa del ciclo.</Vacio> : (
        <ul className="evidencias">
          {lista.map((e) => (
            <li key={e.id} className={vista?.id === e.id ? "activa" : ""}>
              <div>
                <b>{e.nombre_archivo}</b>
                <small>{NOMBRE_PROPOSITO[e.proposito] || e.proposito} · {e.subida_por} · {fecha(e.subida_en)}</small>
              </div>
              <span className="acciones-fila">
                <button className="boton-icono" onClick={() => abrir(e)} aria-label={`Ver o descargar ${e.nombre_archivo}`} title="Ver o descargar"><Icono nombre="ver" size={18} /></button>
                {(user.rol === "ADMINISTRADOR" || e.subida_por_id === user.id) && (
                  <button className="boton-icono peligro" onClick={() => eliminar(e)} aria-label={`Eliminar ${e.nombre_archivo}`}><Icono nombre="borrar" size={18} /></button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Visor archivo={vista} onCerrar={cerrar} />
      {error && <Aviso msg={{ ok: false, text: error }} />}
      {permitidos.length > 0 && (
        <div className="fila">
          <ArchivoConVista archivo={archivo} onArchivo={setArchivo} />
          {permitidos.length > 1 && (
            <Campo etiqueta="Propósito" className="campo-linea">
              <select value={prop || permitidos[0]} onChange={(e) => setProp(e.target.value)}>
                {permitidos.map((p) => <option key={p} value={p}>{NOMBRE_PROPOSITO[p]}</option>)}
              </select>
            </Campo>
          )}
          <button className="boton boton-primario boton-chico" disabled={!archivo || !!problemaArchivo(archivo)} onClick={subir}>Subir evidencia</button>
        </div>
      )}
      <Aviso msg={msg} />
    </section>
  );
}

export function EditarBorrar({ d, user, onCambio, onBorrado }) {
  const [f, setF] = useState({ numero_serie: "", modelo: "", peso_kg: "" });
  const [msg, ejecutar] = useAccion();
  useEffect(() => setF({ numero_serie: d.numero_serie || "", modelo: d.modelo || "", peso_kg: d.peso_kg }), [d.id, d.numero_serie, d.modelo, d.peso_kg]);
  if (d.estado !== "REGISTRADO" || !["GENERADOR", "OPERADOR_CENTRO", "ADMINISTRADOR"].includes(user.rol)) return null;
  const guardar = () => ejecutar(async () => {
    await api(`/dispositivos/${d.id}`, { method: "PATCH", json: { numero_serie: f.numero_serie || null, modelo: f.modelo || null, peso_kg: Number(f.peso_kg) } });
    onCambio();
  }, "Equipo actualizado");
  const eliminar = () => window.confirm("¿Eliminar este equipo registrado?") && ejecutar(async () => {
    await api(`/dispositivos/${d.id}`, { method: "DELETE" }); onBorrado();
  }, "");
  return (
    <section className="bloque">
      <h3>Corregir datos</h3>
      <p className="bloque-nota">Solo mientras el equipo siga en estado Registrado.</p>
      <div className="rejilla-campos">
        <Campo etiqueta="N.º de serie"><input value={f.numero_serie} onChange={(e) => setF({ ...f, numero_serie: e.target.value })} /></Campo>
        <Campo etiqueta="Modelo"><input value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} /></Campo>
        <Campo etiqueta="Peso (kg)"><input type="number" min="0.01" step="0.01" value={f.peso_kg} onChange={(e) => setF({ ...f, peso_kg: e.target.value })} /></Campo>
      </div>
      <div className="fila">
        <button className="boton boton-primario boton-chico" onClick={guardar}>Guardar cambios</button>
        <button className="boton boton-peligro boton-chico" onClick={eliminar}><Icono nombre="borrar" size={18} />Eliminar equipo</button>
      </div>
      <Aviso msg={msg} />
    </section>
  );
}

export function Cierre({ d, user, onCambio, version }) {
  const visor = useVerEvidencia();
  const [evs, setEvs] = useState([]);
  const [centros, setCentros] = useState([]);
  const [ev, setEv] = useState("");
  const [centro, setCentro] = useState("");
  const [msg, ejecutar] = useAccion();
  const aplica = DESTINO[d.estado] && ["COORDINADOR_LOGISTICO", "ADMINISTRADOR"].includes(user.rol);
  useEffect(() => {
    if (!aplica) return;
    api(`/dispositivos/${d.id}/evidencias`).then((l) => setEvs(l.filter((e) => e.proposito === "CIERRE")));
    api("/catalogos/centros").then((c) => setCentros(c.filter((x) => x.tipo === DESTINO[d.estado])));
  }, [aplica, d.id, d.estado, version]);
  if (!aplica) return null;
  const elegida = evs.find((e) => String(e.id) === String(ev));
  const cerrar = () => ejecutar(async () => {
    await api(`/dispositivos/${d.id}/cierre`, { method: "POST", json: { centro_destino_id: Number(centro), evidencia_id: Number(ev) } });
    onCambio();
  }, "Trazabilidad cerrada");
  return (
    <section className="bloque">
      <h3>Cerrar trazabilidad</h3>
      <p className="bloque-nota">Requiere el destino final y una evidencia con propósito Cierre (súbela en Evidencias).</p>
      <div className="rejilla-campos">
        <Campo etiqueta="Destino final">
          <select value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Elige un centro…</option>{centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        </Campo>
        <Campo etiqueta="Evidencia de cierre">
          <select value={ev} onChange={(e) => setEv(e.target.value)}>
            <option value="">{evs.length ? "Elige una evidencia…" : "Aún no hay evidencias de cierre"}</option>
            {evs.map((e) => <option key={e.id} value={e.id}>{e.nombre_archivo}</option>)}
          </select>
        </Campo>
      </div>
      <div className="fila">
        {elegida && (
          <button className="boton boton-suave boton-chico" onClick={() => visor.abrir(elegida)}>
            <Icono nombre="ver" size={18} />Ver evidencia elegida
          </button>
        )}
        <button className="boton boton-primario boton-chico" disabled={!centro || !ev} onClick={cerrar}>Cerrar trazabilidad</button>
      </div>
      <Visor archivo={visor.vista} onCerrar={visor.cerrar} />
      {visor.error && <Aviso msg={{ ok: false, text: visor.error }} />}
      <Aviso msg={msg} />
    </section>
  );
}

export function Transferencias() {
  const [centros, setCentros] = useState([]);
  const [lista, setLista] = useState([]);
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [equipos, setEquipos] = useState([]);
  const [sel, setSel] = useState([]);
  const [actas, setActas] = useState(null);   // transferencia cuya ventana de actas está abierta
  const [msg, ejecutar] = useAccion();
  const cargar = () => api("/transferencias").then(setLista);
  const cargarEquipos = () => (origen ? api(`/dispositivos?centro_id=${origen}&limit=200`).then(setEquipos) : setEquipos([]));
  useEffect(() => { cargar(); api("/catalogos/centros").then(setCentros); }, []);
  useEffect(() => { setSel([]); cargarEquipos(); }, [origen]);
  const alternar = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const crear = () => ejecutar(async () => {
    await api("/transferencias", { method: "POST", json: { centro_origen_id: Number(origen), centro_destino_id: Number(destino), dispositivos: sel } });
    setSel([]); cargar();
  }, "Transferencia creada: falta subir el acta y ejecutarla");
  const ejecutarT = (t) => ejecutar(async () => {
    await api(`/transferencias/${t.id}/ejecutar`, { method: "POST" }); cargar(); cargarEquipos();
  }, `Transferencia ${t.id} ejecutada: los equipos cambiaron de centro`);
  const opciones = (ph) => <><option value="">{ph}</option>{centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</>;
  const pesoSel = equipos.filter((e) => sel.includes(e.id)).reduce((s, e) => s + Number(e.peso_kg), 0);
  return (
    <>
      <Encabezado titulo="Transferencias">
        Mueve equipos entre centros. Cada transferencia necesita un acta antes de ejecutarse.
      </Encabezado>
      <section className="superficie">
        <h2>Nueva transferencia</h2>
        <div className="ruta-centros">
          <Campo etiqueta="Centro de origen"><select value={origen} onChange={(e) => setOrigen(e.target.value)}>{opciones("Elige el origen…")}</select></Campo>
          <Icono nombre="flecha" size={22} className="ruta-flecha" />
          <Campo etiqueta="Centro de destino"><select value={destino} onChange={(e) => setDestino(e.target.value)}>{opciones("Elige el destino…")}</select></Campo>
        </div>
        {origen && equipos.length === 0 && <Vacio>No hay equipos en ese centro. Elige otro origen.</Vacio>}
        {equipos.length > 0 && (
          <fieldset className="seleccion">
            <legend>Equipos en el centro de origen</legend>
            <div className="seleccion-lista">
              {equipos.map((e) => (
                <label key={e.id} className={sel.includes(e.id) ? "on" : ""}>
                  <input type="checkbox" checked={sel.includes(e.id)} onChange={() => alternar(e.id)} />
                  <span className="sel-nombre">#{e.id} · {e.categoria} {e.marca}<small>{e.numero_serie || "Sin serie"}</small></span>
                  <span className="sel-peso">{num(e.peso_kg, 2)} kg</span>
                  <Estado estado={e.estado} />
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="fila fila-fin">
          {sel.length > 0 && <span className="resumen-sel">{sel.length} equipo(s) · {num(pesoSel, 2)} kg</span>}
          <button className="boton boton-primario boton-chico" disabled={!origen || !destino || sel.length === 0} onClick={crear}>
            <Icono nombre="transferir" size={18} />Crear transferencia
          </button>
        </div>
      </section>
      <Aviso msg={msg} />
      <section className="superficie superficie-tabla">
        <h2>Historial</h2>
        {lista.length === 0 ? <Vacio>Aún no hay transferencias registradas.</Vacio> : (
          <div className="tabla-marco">
            <table className="tabla">
              <thead><tr><th>#</th><th>Origen → destino</th><th>Estado</th><th className="num">Equipos</th><th className="num">kg</th><th className="num">Actas</th><th><span className="sr">Acciones</span></th></tr></thead>
              <tbody>
                {lista.map((t) => (
                  <tr key={t.id}>
                    <td className="num">{t.id}</td><td>{t.origen} <span className="tenue">→</span> {t.destino}</td>
                    <td><span className={`chip ${t.estado === "PENDIENTE" ? "chip-oro" : "chip-verde"}`}>{t.estado === "PENDIENTE" ? "Pendiente" : t.estado[0] + t.estado.slice(1).toLowerCase()}</span></td>
                    <td className="num">{t.equipos}</td><td className="num">{num(t.peso_kg, 2)}</td><td className="num">
                      <button className="boton boton-suave boton-chico boton-actas" onClick={() => setActas(t)}
                        aria-label={`Actas de la transferencia ${t.id}: ${t.evidencias}`} title="Ver, descargar o subir actas">
                        <Icono nombre="clip" size={16} />{t.evidencias}
                      </button>
                    </td>
                    <td>{t.estado === "PENDIENTE" && (
                      <span className="acciones-fila">
                        <button className="boton boton-suave boton-chico" onClick={() => setActas(t)}><Icono nombre="subir" size={18} />Subir acta</button>
                        <button className="boton boton-primario boton-chico" disabled={t.evidencias === 0} onClick={() => ejecutarT(t)}
                          title={t.evidencias === 0 ? "Sube el acta antes de ejecutar" : undefined}>Ejecutar</button>
                      </span>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {actas && <ActasTransferencia t={actas} onCerrar={() => setActas(null)} onCambio={cargar} />}
    </>
  );
}

// Ventana de actas de una transferencia: lista con vista y descarga; si está pendiente, subir con previsualización.
function ActasTransferencia({ t, onCerrar, onCambio }) {
  const ref = useRef(null);
  const [lista, setLista] = useState(null);
  const [archivo, setArchivo] = useState(null);
  const visor = useVerEvidencia();
  const [msg, ejecutar] = useAccion();
  const cargar = useCallback(() => api(`/transferencias/${t.id}/evidencias`).then(setLista), [t.id]);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); cargar(); }, [cargar]);
  const subir = () => ejecutar(async () => {
    const f = new FormData();
    f.append("archivo", archivo); f.append("proposito", "TRANSFERENCIA"); f.append("transferencia_id", t.id);
    await api("/evidencias", { method: "POST", formData: f });
    setArchivo(null); cargar(); onCambio();
  }, "Acta subida: ya puedes ejecutar la transferencia");
  return (
    <dialog ref={ref} className="visor visor-actas" onClose={onCerrar} onKeyDown={detenerEscape} aria-label={`Actas de la transferencia ${t.id}`}
      onClick={(e) => e.target === ref.current && ref.current.close()}>
      <div className="visor-caja">
        <header className="visor-cabeza">
          <Icono nombre="clip" size={20} />
          <b>Actas · transferencia #{t.id}<small>{t.origen} → {t.destino}</small></b>
          <button className="boton-icono" onClick={() => ref.current.close()} aria-label="Cerrar"><Icono nombre="cerrar" size={20} /></button>
        </header>
        <div className="actas-cuerpo">
          {!lista ? null : lista.length === 0 ? <Vacio>Esta transferencia aún no tiene actas.</Vacio> : (
            <ul className="evidencias">
              {lista.map((e) => (
                <li key={e.id} className={visor.vista?.id === e.id ? "activa" : ""}>
                  <div><b>{e.nombre_archivo}</b><small>{e.subida_por} · {fecha(e.subida_en)}</small></div>
                  <span className="acciones-fila">
                    <button className="boton-icono" onClick={() => visor.abrir(e)} aria-label={`Ver o descargar ${e.nombre_archivo}`} title="Ver o descargar">
                      <Icono nombre="ver" size={18} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {t.estado === "PENDIENTE" && (
            <div className="fila">
              <ArchivoConVista archivo={archivo} onArchivo={setArchivo} texto="Elegir acta" />
              <button className="boton boton-primario boton-chico" disabled={!archivo || !!problemaArchivo(archivo)} onClick={subir}>
                <Icono nombre="subir" size={18} />Subir acta
              </button>
            </div>
          )}
          <Aviso msg={visor.error ? { ok: false, text: visor.error } : msg} />
        </div>
      </div>
      <Visor archivo={visor.vista} onCerrar={visor.cerrar} />
    </dialog>
  );
}
