import { useCallback, useEffect, useRef, useState } from "react";
import { api, getToken, setToken } from "./api";
import { Cierre, EditarBorrar, Evidencias, Transferencias } from "./Extras";
import Indicadores from "./Indicadores";
import Landing from "./landing/Landing";
import Acceso from "./landing/Acceso";
import RedFlujo from "./landing/RedFlujo";
import Solicitudes from "./Solicitudes";
import { Icono, Marca } from "./landing/Iconos";
import { Aviso, Campo, Cargando, Encabezado, Estado, Paginacion, Vacio, fecha, legible, nombreEstado, num, useAccion, usePaginado } from "./ui";
import "./landing/landing.css";
import "./sistema.css";

// Qué ve cada rol (el backend vuelve a validar todo: esto solo ordena la interfaz)
const VER_DISP = ["GENERADOR", "OPERADOR_CENTRO", "TECNICO_EVALUADOR", "COORDINADOR_LOGISTICO", "REACONDICIONADOR", "ADMINISTRADOR", "COMITE_ARQUITECTURA"];
const VER_IND = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO", "OPERADOR_CENTRO", "TECNICO_EVALUADOR", "COMITE_ARQUITECTURA"];
const VER_RED = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO", "COMITE_ARQUITECTURA"];
const VER_TRANSF = ["ADMINISTRADOR", "COORDINADOR_LOGISTICO"];
const VER_SOL = ["GENERADOR", "OPERADOR_CENTRO", "COORDINADOR_LOGISTICO", "ADMINISTRADOR", "COMITE_ARQUITECTURA"];
const MOVER = ["COORDINADOR_LOGISTICO", "REACONDICIONADOR", "ADMINISTRADOR"];
const TRATAMIENTO = ["REACONDICIONAMIENTO", "ASIGNADO", "RECICLAJE", "VALORIZADO", "DISPOSICION"];
const NOMBRE_ROL = {
  GENERADOR: "Generador", OPERADOR_CENTRO: "Operador de centro", TECNICO_EVALUADOR: "Técnico evaluador",
  COORDINADOR_LOGISTICO: "Coordinador logístico", REACONDICIONADOR: "Reacondicionador", ENTIDAD_BENEFICIARIA: "Entidad beneficiaria",
  ADMINISTRADOR: "Administrador", COMITE_ARQUITECTURA: "Comité de arquitectura",
};

// Panel lateral con el detalle de un dispositivo: se cierra con Esc, con el botón o tocando el fondo.
function Hoja({ titulo, onCerrar, children }) {
  const cerrar = useRef(null);
  useEffect(() => {
    cerrar.current?.focus();
    const tecla = (e) => e.key === "Escape" && onCerrar();
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [onCerrar]);
  return (
    <>
      <div className="hoja-fondo" onClick={onCerrar} aria-hidden="true" />
      <aside className="hoja" role="dialog" aria-label={titulo}>
        <button ref={cerrar} className="boton-icono hoja-cerrar" onClick={onCerrar} aria-label="Cerrar detalle"><Icono nombre="cerrar" size={20} /></button>
        {children}
      </aside>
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
  if (!t) return <Cargando filas={5} />;
  const d = t.dispositivo;
  const refrescar = () => { cargar(); onCambio(); };
  const evaluar = () => ejecutar(async () => {
    await api(`/dispositivos/${id}/evaluacion`, { method: "POST", json: { clasificacion_id: Number(claseSel) } });
    refrescar();
  }, "Evaluación registrada");
  const mover = (estado) => ejecutar(async () => {
    await api(`/dispositivos/${id}/estado`, { method: "POST", json: { estado } });
    refrescar();
  }, `Estado cambiado a ${nombreEstado(estado)}`);
  // Los botones salen de la relación T de transiciones permitidas (catálogo del backend)
  const siguientes = trans.filter((x) => x.origen === d.estado && TRATAMIENTO.includes(x.destino));
  const evaluable = user.rol === "TECNICO_EVALUADOR" && ["RECOLECTADO", "EVALUADO"].includes(d.estado);
  const movible = MOVER.includes(user.rol) && siguientes.length > 0;
  return (
    <div className="detalle">
      <header className="detalle-cabeza">
        <p className="detalle-id">Dispositivo #{d.id}</p>
        <h2>{d.categoria} {d.marca}</h2>
        <Estado estado={d.estado} />
      </header>
      <dl className="datos">
        <div><dt>N.º de serie</dt><dd>{d.numero_serie || "—"}</dd></div>
        <div><dt>Peso</dt><dd>{num(d.peso_kg, 2)} kg</dd></div>
        <div><dt>Lote</dt><dd>{d.lote || "—"}</dd></div>
        <div><dt>Clasificación</dt><dd>{d.clasificacion ? legible(d.clasificacion) : "Sin evaluar"}</dd></div>
        <div className="ancho"><dt>Centro actual</dt><dd>{d.centro_actual || "—"}</dd></div>
      </dl>
      {t.cierre && (
        <p className="aviso ok"><Icono nombre="ok" size={18} />Trazabilidad cerrada: {legible(t.cierre.tipo_destino)} en {t.cierre.centro_destino} ({fecha(t.cierre.fecha_confirmacion)})</p>
      )}

      {(evaluable || movible) && (
        <section className="bloque">
          <h3>Siguiente paso</h3>
          {evaluable && (
            <div className="fila">
              <Campo etiqueta="Clasificación técnica" className="crece">
                <select value={claseSel} onChange={(e) => setClaseSel(e.target.value)}>
                  <option value="">Elige una clasificación…</option>
                  {clas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                </select>
              </Campo>
              <button className="boton boton-primario boton-chico" disabled={!claseSel} onClick={evaluar}>Registrar evaluación</button>
            </div>
          )}
          {movible && (
            <div className="fila">
              {siguientes.map((s) => (
                <button className="boton boton-suave boton-chico" key={s.destino} onClick={() => mover(s.destino)}>
                  Pasar a {nombreEstado(s.destino)}<Icono nombre="flecha" size={18} />
                </button>
              ))}
            </div>
          )}
        </section>
      )}
      <Aviso msg={msg} />
      <EditarBorrar d={d} user={user} onCambio={refrescar} onBorrado={onBorrado} />
      <Cierre d={d} user={user} onCambio={refrescar} version={ver} />
      <Evidencias dispositivoId={id} user={user} onCambio={() => setVer(ver + 1)} />
      <section className="bloque">
        <h3>Historial de estados</h3>
        <ol className="historial">
          {t.historial.map((h, i) => (
            <li key={i}>
              <b>{nombreEstado(h.estado_nuevo)}</b>
              {h.estado_anterior && <span className="tenue"> desde {nombreEstado(h.estado_anterior)}</span>}
              <small>{h.usuario} · {fecha(h.cambiado_en)}{h.nota ? ` · ${h.nota}` : ""}</small>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function Dispositivos({ user }) {
  const [lista, setLista] = useState(null);
  const [estados, setEstados] = useState([]);
  const [estado, setEstado] = useState("");
  const [sel, setSel] = useState(null);
  const [err, setErr] = useState("");
  // La API entrega hasta 200 por consulta: se piden tandas hasta traer todos, y se pagina aquí de 10 en 10
  const cargar = useCallback(async () => {
    try {
      const todos = [];
      for (let offset = 0; ; offset += 200) {
        const tanda = await api(`/dispositivos?limit=200&offset=${offset}${estado ? `&estado=${estado}` : ""}`);
        todos.push(...tanda);
        if (tanda.length < 200) break;
      }
      setLista(todos);
    } catch (e) { setErr(e.message); }
  }, [estado]);
  const pag = usePaginado(lista || [], 10, estado);
  const tablaRef = useRef(null);
  const subir = () => tablaRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { api("/catalogos/estados").then(setEstados); }, []);
  const cerrarHoja = useCallback(() => setSel(null), []);
  return (
    <>
      <Encabezado titulo="Dispositivos" acciones={
        <>
          <Campo etiqueta="Estado" className="campo-linea">
            <select value={estado} onChange={(e) => setEstado(e.target.value)}>
              <option value="">Todos</option>
              {estados.map((e) => <option key={e.id} value={e.codigo}>{e.nombre}</option>)}
            </select>
          </Campo>
          <button className="boton boton-suave boton-chico" onClick={cargar}><Icono nombre="actualizar" size={18} />Actualizar</button>
        </>
      }>
        Cada equipo de la red con su estado en el ciclo. Elige uno para ver su trazabilidad completa.
      </Encabezado>
      {err && <p className="aviso error" role="alert">{err}</p>}
      <section className="superficie superficie-tabla" ref={tablaRef}>
        {!lista ? <Cargando filas={8} /> : lista.length === 0 ? <Vacio>No hay equipos en este estado. Prueba con «Todos».</Vacio> : (
          <>
            <p className="superficie-nota">{num(lista.length)} equipos{estado ? ` en estado ${nombreEstado(estado)}` : ""}</p>
            <div className="tabla-marco">
              <table className="tabla tabla-clic">
                <thead><tr><th className="num">#</th><th>Serie</th><th>Equipo</th><th className="num">kg</th><th>Estado</th><th>Clasificación</th><th>Lote</th><th>Centro</th></tr></thead>
                <tbody>
                  {pag.items.map((d) => (
                    <tr key={d.id} className={sel === d.id ? "sel" : ""} onClick={() => setSel(d.id)}>
                      <td className="num"><button className="enlace-fila" onClick={(e) => { e.stopPropagation(); setSel(d.id); }} aria-label={`Ver dispositivo ${d.id}`}>{d.id}</button></td>
                      <td className="mono sin-corte">{d.numero_serie || "—"}</td>
                      <td><b>{d.categoria}</b> <span className="tenue">{d.marca}</span></td>
                      <td className="num">{num(d.peso_kg, 2)}</td>
                      <td><Estado estado={d.estado} /></td>
                      <td>{d.clasificacion ? legible(d.clasificacion) : <span className="tenue">—</span>}</td>
                      <td className="mono sin-corte">{d.lote || <span className="tenue">—</span>}</td>
                      <td>{d.centro_actual || <span className="tenue">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Paginacion p={pag} nombre="equipos" onCambio={subir} />
          </>
        )}
      </section>
      {sel && (
        <Hoja titulo={`Dispositivo ${sel}`} onCerrar={cerrarHoja}>
          <Detalle id={sel} user={user} onCambio={cargar} onBorrado={() => { setSel(null); cargar(); }} />
        </Hoja>
      )}
    </>
  );
}

const filaNueva = () => ({ categoria_id: "", marca_id: "", modelo: "", numero_serie: "", peso_kg: "" });

function Lotes({ user }) {
  const [lotes, setLotes] = useState(null);
  const [cats, setCats] = useState([]);
  const [marcas, setMarcas] = useState([]);
  const [acopios, setAcopios] = useState([]);
  const [filas, setFilas] = useState([filaNueva()]);
  const [centroId, setCentroId] = useState("");
  const [msg, ejecutar] = useAccion();
  const cargar = () => api("/lotes").then(setLotes);
  const pagLotes = usePaginado(lotes || [], 10);
  const tablaLotes = useRef(null);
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
  const pesoForm = filas.reduce((s, f) => s + (Number(f.peso_kg) || 0), 0);
  return (
    <>
      <Encabezado titulo="Lotes" acciones={puedeRecibir && (
        <Campo etiqueta="Centro que recibe" className="campo-linea">
          <select value={centroId} onChange={(e) => setCentroId(e.target.value)}>
            <option value="">Elige un centro de acopio…</option>
            {acopios.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
      )}>
        {user.rol === "GENERADOR"
          ? "Registra los equipos que entregas a la red. Cada lote recibe un código único."
          : "Lotes entregados por los generadores. Un centro de acopio confirma su recepción."}
      </Encabezado>

      {user.rol === "GENERADOR" && (
        <form className="superficie" onSubmit={registrar}>
          <h2>Registrar lote de equipos</h2>
          <div className="lote-filas">
            {filas.map((f, i) => (
              <div className="lote-fila" key={i}>
                <Campo etiqueta="Categoría">
                  <select required value={f.categoria_id} onChange={(e) => cambiar(i, "categoria_id", e.target.value)}>
                    <option value="">Elige…</option>{cats.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                </Campo>
                <Campo etiqueta="Marca">
                  <select required value={f.marca_id} onChange={(e) => cambiar(i, "marca_id", e.target.value)}>
                    <option value="">Elige…</option>{marcas.map((m) => <option key={m.id} value={m.id}>{m.nombre}</option>)}
                  </select>
                </Campo>
                <Campo etiqueta="Modelo"><input value={f.modelo} onChange={(e) => cambiar(i, "modelo", e.target.value)} /></Campo>
                <Campo etiqueta="N.º de serie"><input value={f.numero_serie} onChange={(e) => cambiar(i, "numero_serie", e.target.value)} /></Campo>
                <Campo etiqueta="Peso (kg)"><input required type="number" min="0.01" step="0.01" value={f.peso_kg} onChange={(e) => cambiar(i, "peso_kg", e.target.value)} /></Campo>
                <button type="button" className="boton-icono peligro" disabled={filas.length === 1}
                  onClick={() => setFilas(filas.filter((_, j) => j !== i))} aria-label={`Quitar equipo ${i + 1}`}><Icono nombre="borrar" size={18} /></button>
              </div>
            ))}
          </div>
          <div className="fila fila-fin">
            <button type="button" className="boton boton-suave boton-chico" onClick={() => setFilas([...filas, filaNueva()])}><Icono nombre="mas" size={18} />Agregar equipo</button>
            <span className="resumen-sel">{filas.length} equipo(s) · {num(pesoForm, 2)} kg</span>
            <button className="boton boton-primario boton-chico">Registrar lote</button>
          </div>
        </form>
      )}
      <Aviso msg={msg} />
      <section className="superficie superficie-tabla" ref={tablaLotes}>
        {!lotes ? <Cargando /> : lotes.length === 0 ? <Vacio>Aún no hay lotes registrados.</Vacio> : (
          <div className="tabla-marco">
            <table className="tabla">
              <thead><tr><th>Código</th><th className="num">Equipos</th><th>Creado</th><th>Recepción</th><th><span className="sr">Acciones</span></th></tr></thead>
              <tbody>
                {pagLotes.items.map((l) => (
                  <tr key={l.id}>
                    <td><b className="mono">{l.codigo}</b></td><td className="num">{l.cantidad_dispositivos}</td><td className="tenue">{fecha(l.creado_en)}</td>
                    <td>{l.recibido ? <span className="chip chip-verde">Recibido</span> : <span className="chip chip-oro">Pendiente</span>}</td>
                    <td>{puedeRecibir && !l.recibido && (
                      <button className="boton boton-primario boton-chico" disabled={!centroId} onClick={() => recibir(l.id)}
                        title={!centroId ? "Elige primero el centro que recibe" : undefined}>Recibir</button>
                    )}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {lotes && <Paginacion p={pagLotes} nombre="lotes" onCambio={() => tablaLotes.current?.scrollIntoView({ behavior: "smooth", block: "start" })} />}
      </section>
    </>
  );
}

function Red() {
  const [esc, setEsc] = useState(null);
  const [centros, setCentros] = useState([]);
  const [res, setRes] = useState(null);
  const [calculando, setCalculando] = useState(null);
  const [msg, ejecutar] = useAccion();
  const cargar = () => api("/red/escenarios").then(setEsc);
  useEffect(() => { cargar(); api("/catalogos/centros").then(setCentros); }, []);
  const calcular = async (e) => {
    setCalculando(e.id);
    await ejecutar(async () => {
      setRes(await api(`/red/escenarios/${e.id}/flujo`, { method: "POST" }));
      cargar();
    }, `Flujo calculado para «${e.nombre}»`);
    setCalculando(null);
  };
  return (
    <>
      <Encabezado titulo="Red de flujo">
        Cada escenario es un grafo dirigido con capacidades (kg por periodo). El cálculo lee la red desde la base y encuentra el flujo máximo y el corte mínimo.
      </Encabezado>
      {!esc ? <Cargando /> : (
        <ul className="escenarios">
          {esc.map((e) => (
            <li key={e.id} className="superficie">
              <div>
                <h2>{e.nombre}</h2>
                <p className="tenue">{e.descripcion}</p>
              </div>
              <p className="escenario-dato"><b>{e.aristas}</b> conexiones</p>
              <p className="escenario-dato"><b>{e.ultimo_flujo_maximo != null ? num(e.ultimo_flujo_maximo) : "—"}</b> último flujo máximo</p>
              <button className="boton boton-primario boton-chico" disabled={calculando === e.id} onClick={() => calcular(e)}>
                <Icono nombre="calcular" size={18} />{calculando === e.id ? "Calculando…" : "Calcular"}
              </button>
            </li>
          ))}
        </ul>
      )}
      <Aviso msg={msg} />
      {res && (
        <section className="superficie">
          <h2>{res.escenario}</h2>
          <p className="superficie-nota">
            Flujo máximo {num(res.flujo_maximo)} {res.unidad} = corte mínimo {num(res.capacidad_corte_minimo)}.
            Fuentes: {res.fuentes.join(", ")} · Sumideros: {res.sumideros.join(", ")}.
          </p>
          <div className="red-incrustada"><RedFlujo red={[res]} centros={centros} detalle /></div>
        </section>
      )}
    </>
  );
}

// Sin sesión: página principal (#/) o pantalla de acceso (#/ingresar). Sin dependencias de router.
function usePantallaPublica() {
  const leer = () => (window.location.hash === "#/ingresar" ? "acceso" : "inicio");
  const [pantalla, setPantalla] = useState(leer);
  useEffect(() => {
    const cambio = () => setPantalla(leer());
    window.addEventListener("hashchange", cambio);
    return () => window.removeEventListener("hashchange", cambio);
  }, []);
  const ir = (p) => {
    if (p === "acceso") window.location.hash = "#/ingresar";
    else history.pushState("", document.title, window.location.pathname + window.location.search);
    setPantalla(p);
    window.scrollTo(0, 0);
  };
  return [pantalla, ir];
}

export default function App() {
  const [user, setUser] = useState(null);
  const [pantalla, irA] = usePantallaPublica();
  const [cargando, setCargando] = useState(!!getToken());
  const [tab, setTab] = useState("dispositivos");
  useEffect(() => {
    if (getToken()) api("/auth/me").then(setUser).catch(() => setToken(null)).finally(() => setCargando(false));
  }, []);
  if (cargando) return <div className="lp sis"><main className="sis-main"><Cargando /></main></div>;
  if (!user) {
    return pantalla === "acceso"
      ? <Acceso onLogin={(u) => { setUser(u); irA("inicio"); }} onVolver={() => irA("inicio")} />
      : <Landing onIngresar={() => irA("acceso")} />;
  }

  const tabs = [];
  if (VER_IND.includes(user.rol)) tabs.push(["indicadores", "Indicadores"]);
  if (VER_DISP.includes(user.rol)) tabs.push(["dispositivos", "Dispositivos"], ["lotes", "Lotes"]);
  if (VER_SOL.includes(user.rol)) tabs.push(["solicitudes", "Solicitudes"]);
  if (VER_TRANSF.includes(user.rol)) tabs.push(["transferencias", "Transferencias"]);
  if (VER_RED.includes(user.rol)) tabs.push(["red", "Red de flujo"]);
  const actual = tabs.some(([k]) => k === tab) ? tab : tabs[0]?.[0];
  const salir = () => { setToken(null); setUser(null); };
  const ir = (k) => { setTab(k); window.scrollTo(0, 0); };
  return (
    <div className="lp sis">
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="sis-barra vidrio">
        <span className="lp-marca"><Marca size={30} /><span>EcoRAEE<em>Cloud</em></span></span>
        <nav className="sis-pestanas" aria-label="Secciones del sistema">
          {tabs.map(([k, n]) => (
            <button key={k} className={k === actual ? "on" : ""} aria-current={k === actual ? "page" : undefined} onClick={() => ir(k)}>{n}</button>
          ))}
        </nav>
        <span className="sis-usuario">
          <span className="sis-quien"><b>{user.nombre_completo}</b><small>{NOMBRE_ROL[user.rol] || user.rol}</small></span>
          <button className="boton boton-suave boton-chico" onClick={salir}><Icono nombre="salir" size={18} />Salir</button>
        </span>
      </header>
      <main className="sis-main" id="contenido">
        {!actual && (
          <>
            <Encabezado titulo={`Hola, ${user.nombre_completo.split(" ")[0]}`}>
              Tu rol ({NOMBRE_ROL[user.rol] || user.rol}) todavía no tiene vistas en esta versión del sistema.
            </Encabezado>
            <Vacio>Mientras tanto, el resumen público de la red está en la página principal.</Vacio>
          </>
        )}
        {actual === "indicadores" && <Indicadores user={user} />}
        {actual === "dispositivos" && <Dispositivos user={user} />}
        {actual === "lotes" && <Lotes user={user} />}
        {actual === "solicitudes" && <Solicitudes user={user} />}
        {actual === "transferencias" && <Transferencias />}
        {actual === "red" && <Red />}
      </main>
    </div>
  );
}
