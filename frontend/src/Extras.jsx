import { useCallback, useEffect, useState } from "react";
import { api, apiBlob } from "./api";

const PROPOSITOS = { TECNICO_EVALUADOR: ["EVALUACION"], OPERADOR_CENTRO: ["RECEPCION"], COORDINADOR_LOGISTICO: ["CIERRE"], ADMINISTRADOR: ["RECEPCION", "EVALUACION", "CIERRE"] };
const DESTINO = { ASIGNADO: "BENEFICIARIO", VALORIZADO: "RECICLAJE", DISPOSICION: "DISPOSICION" };
const fecha = (s) => (s ? new Date(s).toLocaleString() : "—");

function useAccion() {
  const [msg, setMsg] = useState(null);
  const ejecutar = async (fn, okText) => {
    try { await fn(); setMsg({ ok: true, text: okText }); return true; }
    catch (e) { setMsg({ ok: false, text: e.message }); return false; }
  };
  return [msg, ejecutar];
}
const Aviso = ({ msg }) => (msg?.text ? <p className={msg.ok ? "ok" : "error"}>{msg.text}</p> : null);

export function Evidencias({ dispositivoId, user, onCambio }) {
  const [lista, setLista] = useState([]);
  const [archivo, setArchivo] = useState(null);
  const [prop, setProp] = useState("");
  const [vista, setVista] = useState(null);
  const [clave, setClave] = useState(0);
  const [msg, ejecutar] = useAccion();
  const permitidos = PROPOSITOS[user.rol] || [];
  const cargar = useCallback(() => api(`/dispositivos/${dispositivoId}/evidencias`).then(setLista), [dispositivoId]);
  useEffect(() => { setVista(null); cargar(); }, [cargar]);
  const subir = () => ejecutar(async () => {
    const f = new FormData();
    f.append("archivo", archivo); f.append("proposito", prop || permitidos[0]); f.append("dispositivo_id", dispositivoId);
    await api("/evidencias", { method: "POST", formData: f });
    setArchivo(null); setClave(clave + 1); cargar(); onCambio?.();
  }, "Evidencia subida");
  const ver = (e) => ejecutar(async () => {
    const { url } = await api(`/evidencias/${e.id}/acceso`);   // S3: URL prefirmada; local: ruta de la API
    setVista({ url: url.startsWith("http") ? url : await apiBlob(url), pdf: e.nombre_archivo.toLowerCase().endsWith(".pdf") });
  }, "");
  const eliminar = (e) => window.confirm(`¿Eliminar «${e.nombre_archivo}»?`) && ejecutar(async () => {
    await api(`/evidencias/${e.id}`, { method: "DELETE" }); setVista(null); cargar(); onCambio?.();
  }, "Evidencia eliminada");
  return (
    <>
      <h4>Evidencias</h4>
      {lista.length === 0 ? <p>Sin evidencias.</p> : (
        <table>
          <thead><tr><th>Archivo</th><th>Propósito</th><th>Subida por</th><th>Fecha</th><th></th></tr></thead>
          <tbody>
            {lista.map((e) => (
              <tr key={e.id} style={{ cursor: "default" }}>
                <td>{e.nombre_archivo}</td><td>{e.proposito}</td><td>{e.subida_por}</td><td>{fecha(e.subida_en)}</td>
                <td>
                  <button className="sec" onClick={() => ver(e)}>Ver</button>{" "}
                  {(user.rol === "ADMINISTRADOR" || e.subida_por_id === user.id) && <button className="sec" onClick={() => eliminar(e)}>Eliminar</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {vista && (vista.pdf
        ? <iframe title="evidencia" src={vista.url} style={{ width: "100%", height: 420, border: "1px solid #dcdce2" }} />
        : <img alt="evidencia" src={vista.url} style={{ maxWidth: "100%", maxHeight: 420, marginTop: 8 }} />)}
      {permitidos.length > 0 && (
        <div className="fila">
          <input key={clave} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => setArchivo(e.target.files[0] || null)} />
          {permitidos.length > 1 && (
            <select value={prop || permitidos[0]} onChange={(e) => setProp(e.target.value)}>{permitidos.map((p) => <option key={p}>{p}</option>)}</select>
          )}
          <button disabled={!archivo} onClick={subir}>Subir evidencia</button>
        </div>
      )}
      <Aviso msg={msg} />
    </>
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
    <>
      <h4>Corregir o eliminar (solo mientras esté REGISTRADO)</h4>
      <div className="fila">
        <input placeholder="N.º de serie" value={f.numero_serie} onChange={(e) => setF({ ...f, numero_serie: e.target.value })} />
        <input placeholder="Modelo" value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} />
        <input type="number" min="0.01" step="0.01" style={{ width: 90 }} value={f.peso_kg} onChange={(e) => setF({ ...f, peso_kg: e.target.value })} />
        <button onClick={guardar}>Guardar cambios</button>
        <button className="sec" onClick={eliminar}>Eliminar equipo</button>
      </div>
      <Aviso msg={msg} />
    </>
  );
}

export function Cierre({ d, user, onCambio, version }) {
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
  const cerrar = () => ejecutar(async () => {
    await api(`/dispositivos/${d.id}/cierre`, { method: "POST", json: { centro_destino_id: Number(centro), evidencia_id: Number(ev) } });
    onCambio();
  }, "Trazabilidad cerrada");
  return (
    <>
      <h4>Cerrar trazabilidad</h4>
      <p>Requiere destino final y una evidencia con propósito CIERRE (súbela abajo).</p>
      <div className="fila">
        <select value={centro} onChange={(e) => setCentro(e.target.value)}><option value="">Destino final…</option>{centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
        <select value={ev} onChange={(e) => setEv(e.target.value)}><option value="">Evidencia de cierre…</option>{evs.map((e) => <option key={e.id} value={e.id}>{e.nombre_archivo}</option>)}</select>
        <button disabled={!centro || !ev} onClick={cerrar}>Cerrar trazabilidad</button>
      </div>
      <Aviso msg={msg} />
    </>
  );
}

export function Transferencias() {
  const [centros, setCentros] = useState([]);
  const [lista, setLista] = useState([]);
  const [origen, setOrigen] = useState("");
  const [destino, setDestino] = useState("");
  const [equipos, setEquipos] = useState([]);
  const [sel, setSel] = useState([]);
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
  const subirActa = (t, file) => file && ejecutar(async () => {
    const f = new FormData();
    f.append("archivo", file); f.append("proposito", "TRANSFERENCIA"); f.append("transferencia_id", t.id);
    await api("/evidencias", { method: "POST", formData: f }); cargar();
  }, `Acta subida a la transferencia ${t.id}`);
  const ejecutarT = (t) => ejecutar(async () => {
    await api(`/transferencias/${t.id}/ejecutar`, { method: "POST" }); cargar(); cargarEquipos();
  }, `Transferencia ${t.id} ejecutada: los equipos cambiaron de centro`);
  const opciones = (ph) => <><option value="">{ph}</option>{centros.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</>;
  return (
    <>
      <div className="panel">
        <h3>Nueva transferencia</h3>
        <div className="fila">
          <select value={origen} onChange={(e) => setOrigen(e.target.value)}>{opciones("Centro de origen…")}</select>
          <select value={destino} onChange={(e) => setDestino(e.target.value)}>{opciones("Centro de destino…")}</select>
          <button disabled={!origen || !destino || sel.length === 0} onClick={crear}>Crear con {sel.length} equipo(s)</button>
        </div>
        {origen && equipos.length === 0 && <p>No hay equipos en ese centro.</p>}
        {equipos.map((e) => (
          <label key={e.id} style={{ display: "block", fontSize: ".9rem" }}>
            <input type="checkbox" checked={sel.includes(e.id)} onChange={() => alternar(e.id)} /> #{e.id} · {e.categoria} {e.marca} · {e.numero_serie || "sin serie"} · {e.peso_kg} kg · {e.estado}
          </label>
        ))}
      </div>
      <Aviso msg={msg} />
      <table>
        <thead><tr><th>#</th><th>Origen → destino</th><th>Estado</th><th>Equipos</th><th>kg</th><th>Actas</th><th></th></tr></thead>
        <tbody>
          {lista.map((t) => (
            <tr key={t.id} style={{ cursor: "default" }}>
              <td>{t.id}</td><td>{t.origen} → {t.destino}</td><td>{t.estado}</td><td>{t.equipos}</td><td>{Number(t.peso_kg).toFixed(2)}</td><td>{t.evidencias}</td>
              <td>{t.estado === "PENDIENTE" && (
                <>
                  <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => subirActa(t, e.target.files[0])} />{" "}
                  <button disabled={t.evidencias === 0} onClick={() => ejecutarT(t)}>Ejecutar</button>
                </>
              )}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
