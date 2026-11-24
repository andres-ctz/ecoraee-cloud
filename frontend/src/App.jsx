import { useCallback, useEffect, useState } from "react";
import { api, getToken, setToken } from "./api";
import { Cierre, EditarBorrar, Evidencias, Transferencias } from "./Extras";

// Qué ve cada rol (el backend vuelve a validar todo: esto solo ordena la interfaz)
const VER_DISP = ["GENERADOR", "OPERADOR_CENTRO", "TECNICO_EVALUADOR", "COORDINADOR_LOGISTICO", "REACONDICIONADOR", "ADMINISTRADOR", "COMITE_ARQUITECTURA"];
const VER_IND = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO", "OPERADOR_CENTRO", "TECNICO_EVALUADOR", "COMITE_ARQUITECTURA"];
const VER_RED = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO", "COMITE_ARQUITECTURA"];
const VER_TRANSF = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO"];
const MOVER = ["COORDINADOR_LOGISTICO", "REACONDICIONADOR", "ADMINISTRADOR"];
const TRATAMIENTO = ["REACONDICIONAMIENTO", "ASIGNADO", "RECICLAJE", "VALORIZADO", "DISPOSICION"];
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

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, ejecutar] = useAccion();
  const entrar = (e) => {
    e.preventDefault();
    ejecutar(async () => {
      const r = await api("/auth/login", { method: "POST", form: { username: email, password } });
      setToken(r.access_token);
      onLogin(await api("/auth/me"));
    }, "");
  };
  return (
    <form className="login" onSubmit={entrar}>
      <h2>EcoRAEE Cloud</h2>
      <input type="email" placeholder="Correo" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <input type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
      <button>Ingresar</button>
      <Aviso msg={msg} />
    </form>
  );
}

function Indicadores() {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => { api("/indicadores/resumen").then(setD).catch((e) => setErr(e.message)); }, []);
  if (err) return <p className="error">{err}</p>;
  if (!d) return <p>Cargando…</p>;
  const max = Math.max(1, ...d.por_estado.map((x) => x.cantidad));
  return (
    <>
      <div className="cards">
        <div className="card"><b>{d.total_dispositivos}</b>Dispositivos</div>
        <div className="card"><b>{d.trazabilidad_cerrada}</b>Trazabilidad cerrada</div>
        <div className="card"><b>{d.trazabilidad_cerrada_pct}%</b>Con trazabilidad completa</div>
      </div>
      <h3>Dispositivos por estado</h3>
      {d.por_estado.map((x) => (
        <div className="barra" key={x.estado}>
          <span>{x.estado}</span>
          <div><i style={{ width: `${(100 * x.cantidad) / max}%` }} /></div>
          <em>{x.cantidad} · {Number(x.peso_kg).toFixed(1)} kg</em>
        </div>
      ))}
    </>
  );
}

function Detalle({ id, user, onCambio, onBorrado }) {
  const [t, setT] = useState(null);
  const [ver, setVer] = useState(0);
  const [clas, setClas] = useState([]);
  const [trans, setTrans] = useState([]);
  const [claseSel, setClaseSel] = useState("");
  const [msg, ejecutar] = useAccion();
  const cargar = useCallback(() => api(`/dispositivos/${id}/trazabilidad`).then(setT), [id]);
  useEffect(() => {
    setT(null);
    cargar();
    api("/catalogos/clasificaciones").then(setClas);
    api("/catalogos/transiciones").then(setTrans);
  }, [id, cargar]);
  if (!t) return <p>Cargando…</p>;
  const d = t.dispositivo;
  const refrescar = () => { cargar(); onCambio(); };
  const evaluar = () => ejecutar(async () => {
    await api(`/dispositivos/${id}/evaluacion`, { method: "POST", json: { clasificacion_id: Number(claseSel) } });
    refrescar();
  }, "Evaluación registrada");
  const mover = (estado) => ejecutar(async () => {
    await api(`/dispositivos/${id}/estado`, { method: "POST", json: { estado } });
    refrescar();
  }, `Estado cambiado a ${estado}`);
  // Los botones salen de la relación T de transiciones permitidas (catálogo del backend)
  const siguientes = trans.filter((x) => x.origen === d.estado && TRATAMIENTO.includes(x.destino));
  return (
    <div className="panel">
      <h3>Dispositivo #{d.id} · {d.categoria} {d.marca} <span className="estado">{d.estado}</span></h3>
      <p>Serie: {d.numero_serie || "—"} · Peso: {d.peso_kg} kg · Lote: {d.lote || "—"} · Clasificación: {d.clasificacion || "—"} · Centro: {d.centro_actual || "—"}</p>
      {user.rol === "TECNICO_EVALUADOR" && ["RECOLECTADO", "EVALUADO"].includes(d.estado) && (
        <div className="fila">
          <select value={claseSel} onChange={(e) => setClaseSel(e.target.value)}>
            <option value="">Clasificación técnica…</option>
            {clas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <button disabled={!claseSel} onClick={evaluar}>Registrar evaluación</button>
        </div>
      )}
      {MOVER.includes(user.rol) && siguientes.length > 0 && (
        <div className="fila">
          {siguientes.map((s) => <button className="sec" key={s.destino} onClick={() => mover(s.destino)}>Pasar a {s.destino}</button>)}
        </div>
      )}
      <Aviso msg={msg} />
      <EditarBorrar d={d} user={user} onCambio={refrescar} onBorrado={onBorrado} />
      <Cierre d={d} user={user} onCambio={refrescar} version={ver} />
      <Evidencias dispositivoId={id} user={user} onCambio={() => setVer(ver + 1)} />
      <h4>Historial de estados</h4>
      <ol>
        {t.historial.map((h, i) => (
          <li key={i}>{h.estado_anterior ? `${h.estado_anterior} → ` : ""}<b>{h.estado_nuevo}</b> — {h.usuario}, {fecha(h.cambiado_en)}{h.nota ? ` (${h.nota})` : ""}</li>
        ))}
      </ol>
      {t.cierre && <p className="ok">Trazabilidad cerrada: {t.cierre.tipo_destino} en {t.cierre.centro_destino} ({fecha(t.cierre.fecha_confirmacion)})</p>}
    </div>
  );
}

function Dispositivos({ user }) {
  const [lista, setLista] = useState([]);
  const [estados, setEstados] = useState([]);
  const [estado, setEstado] = useState("");
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState("");
  const cargar = useCallback(
    () => api(`/dispositivos?limit=200${estado ? `&estado=${estado}` : ""}`).then(setLista).catch((e) => setErr(e.message)),
    [estado],
  );
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { api("/catalogos/estados").then(setEstados); }, []);
  return (
    <>
      <div className="fila">
        <select value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="">Todos los estados</option>
          {estados.map((e) => <option key={e.id} value={e.codigo}>{e.nombre}</option>)}
        </select>
        <button className="sec" onClick={cargar}>Actualizar</button>
      </div>
      {err && <p className="error">{err}</p>}
      <table>
        <thead><tr><th>#</th><th>Serie</th><th>Categoría</th><th>Marca</th><th>kg</th><th>Estado</th><th>Clasificación</th><th>Lote</th><th>Centro</th></tr></thead>
        <tbody>
          {lista.map((d) => (
            <tr key={d.id} className={sel === d.id ? "sel" : ""} onClick={() => setSel(d.id)}>
              <td>{d.id}</td><td>{d.numero_serie}</td><td>{d.categoria}</td><td>{d.marca}</td><td>{d.peso_kg}</td>
              <td>{d.estado}</td><td>{d.clasificacion || "—"}</td><td>{d.lote || "—"}</td><td>{d.centro_actual || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {sel && <Detalle id={sel} user={user} onCambio={cargar} onBorrado={() => { setSel(null); cargar(); }} />}
    </>
  );
}

const filaNueva = () => ({ categoria_id: "", marca_id: "", modelo: "", numero_serie: "", peso_kg: "" });

function Lotes({ user }) {
  const [lotes, setLotes] = useState([]);
  const [cats, setCats] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [acopios, setAcopios] = useState([]);
  const [filas, setFilas] = useState([filaNueva()]);
  const [centroId, setCentroId] = useState("");
  const [msg, ejecutar] = useAccion();
  const cargar = () => api("/lotes").then(setLotes);
  useEffect(() => {
    cargar();
    api("/catalogos/categorias").then(setCats);
    api("/catalogos/marcas").then(setMarcas);
    api("/catalogos/centros").then((c) => setAcopios(c.filter((x) => x.tipo === "ACOPIO")));
  }, []);
  const cambiar = (i, campo, valor) => setFilas(filas.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));
  const registrar = (e) => {
    e.preventDefault();
    ejecutar(async () => {
      const dispositivos = filas.map((f) => ({
        categoria_id: Number(f.categoria_id), marca_id: Number(f.marca_id),
        modelo: f.modelo || null, numero_serie: f.numero_serie || null, peso_kg: Number(f.peso_kg),
      }));
      await api("/lotes", { method: "POST", json: { dispositivos } });
      setFilas([filaNueva()]);
      cargar();
    }, "Lote registrado");
  };
  const recibir = (id) => ejecutar(async () => {
    await api(`/lotes/${id}/recepcion`, { method: "POST", json: { centro_id: Number(centroId) } });
    cargar();
  }, `Lote ${id} recibido`);
  const puedeRecibir = ["OPERADOR_CENTRO", "ADMINISTRADOR"].includes(user.rol);
  return (
    <>
      {user.rol === "GENERADOR" && (
        <form className="panel" onSubmit={registrar}>
          <h3>Registrar lote de equipos</h3>
          {filas.map((f, i) => (
            <div className="fila" key={i}>
              <select required value={f.categoria_id} onChange={(e) => cambiar(i, "categoria_id", e.target.value)}>
                <option value="">Categoría</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
              <select required value={f.marca_id} onChange={(e) => cambiar(i, "marca_id", e.target.value)}>
                <option value="">Marca</option>{marcas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
              </select>
              <input placeholder="Modelo" value={f.modelo} onChange={(e) => cambiar(i, "modelo", e.target.value)} />
              <input placeholder="N.º de serie" value={f.numero_serie} onChange={(e) => cambiar(i, "numero_serie", e.target.value)} />
              <input required type="number" min="0.01" step="0.01" placeholder="kg" style={{ width: 80 }} value={f.peso_kg} onChange={(e) => cambiar(i, "peso_kg", e.target.value)} />
              {filas.length > 1 && <button type="button" className="sec" onClick={() => setFilas(filas.filter((_, j) => j !== i))}>Quitar</button>}
            </div>
          ))}
          <div className="fila">
            <button type="button" className="sec" onClick={() => setFilas([...filas, filaNueva()])}>+ Agregar equipo</button>
            <button>Registrar lote</button>
          </div>
        </form>
      )}
      {puedeRecibir && (
        <div className="fila">
          <select value={centroId} onChange={(e) => setCentroId(e.target.value)}>
            <option value="">Centro de acopio para la recepción…</option>
            {acopios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
      )}
      <Aviso msg={msg} />
      <table>
        <thead><tr><th>Código</th><th>Equipos</th><th>Creado</th><th>Recibido</th><th></th></tr></thead>
        <tbody>
          {lotes.map((l) => (
            <tr key={l.id}>
              <td>{l.codigo}</td><td>{l.cantidad_dispositivos}</td><td>{fecha(l.creado_en)}</td><td>{l.recibido ? "Sí" : "No"}</td>
              <td>{puedeRecibir && !l.recibido && <button disabled={!centroId} onClick={() => recibir(l.id)}>Recibir</button>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Red() {
  const [esc, setEsc] = useState([]);
  const [res, setRes] = useState(null);
  const [msg, ejecutar] = useAccion();
  const cargar = () => api("/red/escenarios").then(setEsc);
  useEffect(() => { cargar(); }, []);
  const calcular = (e) => ejecutar(async () => {
    setRes(await api(`/red/escenarios/${e.id}/flujo`, { method: "POST" }));
    cargar();
  }, `Flujo calculado para «${e.nombre}»`);
  return (
    <>
      <p>Cada escenario es un grafo dirigido con capacidades (kg por periodo). El cálculo lee la red desde la base de datos.</p>
      <table>
        <thead><tr><th>Escenario</th><th>Aristas</th><th>Último flujo máximo</th><th></th></tr></thead>
        <tbody>
          {esc.map((e) => (
            <tr key={e.id} style={{ cursor: "default" }}>
              <td>{e.nombre}<br /><small>{e.descripcion}</small></td><td>{e.aristas}</td>
              <td>{e.ultimo_flujo_maximo ?? "—"}</td><td><button onClick={() => calcular(e)}>Calcular</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Aviso msg={msg} />
      {res && (
        <div className="panel">
          <h3>{res.escenario}: flujo máximo {res.flujo_maximo} {res.unidad} = corte mínimo {res.capacidad_corte_minimo}</h3>
          <p>Fuentes: {res.fuentes.join(", ")} · Sumideros: {res.sumideros.join(", ")}. Las filas resaltadas forman el corte mínimo: son los cuellos de botella.</p>
          <table>
            <thead><tr><th>Origen</th><th>Destino</th><th>Capacidad</th><th>Flujo</th><th>Uso</th><th>Saturada</th></tr></thead>
            <tbody>
              {res.aristas.map((a, i) => (
                <tr key={i} className={a.en_corte_minimo ? "corte" : ""} style={{ cursor: "default" }}>
                  <td>{a.origen}</td><td>{a.destino}</td><td>{a.capacidad}</td><td>{a.flujo}</td><td>{a.uso_pct}%</td><td>{a.saturada ? "Sí" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [cargando, setCargando] = useState(!!getToken());
  const [tab, setTab] = useState("dispositivos");
  useEffect(() => {
    if (getToken()) api("/auth/me").then(setUser).catch(() => setToken(null)).finally(() => setCargando(false));
  }, []);
  if (cargando) return <p style={{ padding: 20 }}>Cargando…</p>;
  if (!user) return <Login onLogin={setUser} />;

  const tabs = [];
  if (VER_IND.includes(user.rol)) tabs.push(["indicadores", "Indicadores"]);
  if (VER_DISP.includes(user.rol)) tabs.push(["dispositivos", "Dispositivos"], ["lotes", "Lotes"]);
  if (VER_TRANSF.includes(user.rol)) tabs.push(["transferencias", "Transferencias"]);
  if (VER_RED.includes(user.rol)) tabs.push(["red", "Red de flujo"]);
  const actual = tabs.some(([k]) => k === tab) ? tab : tabs[0]?.[0];
  const salir = () => { setToken(null); setUser(null); };
  return (
    <>
      <header>
        <b>EcoRAEE Cloud</b>
        <span><small>{user.nombre_completo} · {user.rol.replaceAll("_", " ")}</small><button className="sec" onClick={salir}>Salir</button></span>
      </header>
      <nav>{tabs.map(([k, n]) => <button key={k} className={k === actual ? "on" : ""} onClick={() => setTab(k)}>{n}</button>)}</nav>
      <main>
        {!actual && <p>Tu rol todavía no tiene vistas en esta versión.</p>}
        {actual === "indicadores" && <Indicadores />}
        {actual === "dispositivos" && <Dispositivos user={user} />}
        {actual === "lotes" && <Lotes user={user} />}
        {actual === "transferencias" && <Transferencias />}
        {actual === "red" && <Red />}
      </main>
    </>
  );
}
