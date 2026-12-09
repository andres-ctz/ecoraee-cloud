// Página principal pública de EcoRAEE Cloud: qué es la red, su impacto medido y acceso al sistema.
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Anillo, { Banda } from "./Anillo";
import Carrusel from "./Carrusel";
import RedFlujo from "./RedFlujo";
import { Barras, Cifra, Columnas, Medidor, Waffle } from "./Graficos";
import { Icono, Marca } from "./Iconos";
import { ETAPAS, conteoEtapa, fmt, reducido, useResumenPublico } from "./datos";
import "./landing.css";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Sobre el campo verde los gráficos usan tonos claros: menta, hoja pálida, oro y cobre.
const COLOR = { verde: "var(--menta)", hoja: "#d4f2df", oro: "var(--oro)", cobre: "#e08a52", menta: "var(--menta)" };

const ROL_CENTRO = {
  ACOPIO: "Recibe los lotes de los generadores y verifica lo declarado.",
  REACONDICIONAMIENTO: "Repara y prepara los equipos reutilizables para una segunda vida.",
  RECICLAJE: "Recupera cobre, oro y plásticos de los equipos que no vuelven a usarse.",
  DISPOSICION: "Trata de forma controlada lo que no puede recuperarse.",
  BENEFICIARIO: "Recibe equipos reacondicionados para su comunidad.",
};

const ROLES = ["Generador", "Operador de centro", "Técnico evaluador", "Coordinador logístico",
  "Reacondicionador", "Entidad beneficiaria", "Administrador", "Comité de arquitectura"];

function Diapositiva({ titulo, cifra, texto, nota, children }) {
  return (
    <article className="diapo vidrio vidrio-oscuro">
      <div className="diapo-texto">
        <h3>{titulo}</h3>
        {cifra}
        <p>{texto}</p>
        {nota && <p className="diapo-nota">{nota}</p>}
      </div>
      <div className="diapo-grafico">{children}</div>
    </article>
  );
}

function diapositivasImpacto(d) {
  const t = d.tasas, tot = d.totales;
  const clasif = d.por_clasificacion || [];
  const totalClasif = clasif.reduce((s, c) => s + Number(c.cantidad), 0) || 1;
  const colClasif = { REUTILIZABLE: COLOR.verde, REPARABLE: COLOR.hoja, RECICLABLE: COLOR.oro, NO_RECUPERABLE: COLOR.cobre };
  const categorias = (d.por_categoria || []).filter((c) => Number(c.cantidad) > 0);
  const base = (d.red || []).find((e) => e.escenario === "Escenario base");
  const mejor = (d.red || []).reduce((m, e) => (Number(e.flujo_maximo) > Number(m?.flujo_maximo ?? -1) ? e : m), null);
  const mejora = base && mejor ? ((Number(mejor.flujo_maximo) - Number(base.flujo_maximo)) / Number(base.flujo_maximo)) * 100 : 0;

  return [
    { id: "reuso", pestana: "Reutilización", render: (a) => (
      <Diapositiva titulo="Equipos evaluados que vuelven a usarse"
        cifra={<p className="diapo-cifra"><Cifra valor={t.reutilizacion_pct} activo={a} /><small>%</small></p>}
        texto={`De ${fmt(t.base_equipos_clasificados)} equipos con evaluación técnica, esta es la ruta que siguió cada uno.`}
        nota="Cada cuadro es el 1 % de los equipos clasificados.">
        <Waffle activo={a} etiqueta={`Reutilización ${t.reutilizacion_pct}%, reciclaje ${t.reciclaje_pct}%, disposición ${t.disposicion_pct}%, pendiente ${t.pendiente_pct}%`}
          series={[
            { nombre: "Reutilización", pct: t.reutilizacion_pct, color: COLOR.verde },
            { nombre: "Reciclaje", pct: t.reciclaje_pct, color: COLOR.oro },
            { nombre: "Disposición", pct: t.disposicion_pct, color: COLOR.cobre },
            { nombre: "Sin ruta aún", pct: t.pendiente_pct, color: "rgba(255,255,255,.7)", contorno: true },
          ]} />
      </Diapositiva>) },
    { id: "cierre", pestana: "Trazabilidad cerrada", render: (a) => (
      <Diapositiva titulo="Ciclos cerrados con evidencia"
        cifra={<p className="diapo-cifra"><Cifra valor={tot.cerrados} activo={a} /><small> de {fmt(tot.dispositivos)}</small></p>}
        texto="Un equipo solo cuenta como cerrado cuando tiene destino final, fecha de confirmación y una evidencia que lo respalde."
        nota="Regla RN-08, verificada por la propia base de datos.">
        <Medidor activo={a} pct={tot.trazabilidad_cerrada_pct} pie="trazabilidad completa"
          etiqueta={`${tot.trazabilidad_cerrada_pct}% de los equipos con trazabilidad cerrada`} />
      </Diapositiva>) },
    { id: "clasificacion", pestana: "Clasificación técnica", render: (a) => (
      <Diapositiva titulo="Qué encuentra el técnico al evaluar"
        cifra={<p className="diapo-cifra"><Cifra valor={totalClasif} activo={a} /><small> equipos clasificados</small></p>}
        texto="Solo un técnico evaluador autorizado puede clasificar un equipo. Los no recuperables nunca se asignan a un beneficiario."
        nota="Reglas RN-02 y RN-04.">
        <Columnas activo={a} etiqueta="Clasificación técnica de los equipos evaluados"
          series={clasif.map((c) => ({ nombre: c.nombre, cantidad: c.cantidad, pct: Math.round((100 * c.cantidad) / totalClasif), color: colClasif[c.clasificacion] }))} />
      </Diapositiva>) },
    { id: "peso", pestana: "Peso por categoría", render: (a) => (
      <Diapositiva titulo="Kilos registrados en la red"
        cifra={<p className="diapo-cifra"><Cifra valor={tot.peso_kg} dec={1} activo={a} /><small> kg</small></p>}
        texto={`${fmt(tot.dispositivos)} equipos en ${fmt(tot.lotes)} lotes, desde laptops hasta equipos de red.`}>
        <Barras activo={a} unidad="kg" etiqueta="Peso registrado por categoría de equipo"
          series={categorias.map((c, i) => ({ nombre: c.categoria, valor: c.peso_kg, dec: 1, color: i === 0 ? COLOR.oro : COLOR.hoja }))} />
      </Diapositiva>) },
    { id: "capacidad", pestana: "Capacidad de la red", render: (a) => (
      <Diapositiva titulo="Cuánto puede mover la red cada mes"
        cifra={<p className="diapo-cifra"><small>+</small><Cifra valor={mejora} activo={a} /><small>%</small></p>}
        texto="Ampliar las conexiones que forman el cuello de botella sube el flujo máximo; perder el taller lo desploma."
        nota="Flujo máximo calculado con Edmonds-Karp sobre la red guardada en la base.">
        <Barras activo={a} unidad="kg/mes" etiqueta="Flujo máximo por escenario de la red"
          series={(d.red || []).map((e) => ({ nombre: e.escenario, valor: e.flujo_maximo,
            color: e === base ? COLOR.oro : Number(e.flujo_maximo) > Number(base?.flujo_maximo) ? COLOR.verde : COLOR.cobre }))} />
      </Diapositiva>) },
  ];
}

function tarjetasRed(d) {
  const centros = d.centros || [];
  const maxCap = Math.max(1, ...centros.map((c) => Number(c.capacidad_kg_periodo)));
  return centros.map((c) => {
    const cap = Number(c.capacidad_kg_periodo);
    return {
      id: c.nombre, pestana: c.nombre, render: () => (
        <article className={`tarjeta tipo-${c.tipo.toLowerCase()}`}>
          <h3>{c.nombre}</h3>
          <p>{ROL_CENTRO[c.tipo]}</p>
          <div className="tarjeta-cap">
            {cap > 0 ? (
              <>
                <p><b>{fmt(cap)}</b> kg por periodo</p>
                <div className="cap-pista" role="img" aria-label={`${Math.round((100 * cap) / maxCap)} % de la capacidad del centro más grande`}>
                  <div className="cap-relleno" style={{ width: `${(100 * cap) / maxCap}%` }} />
                </div>
              </>
            ) : <p><b>Destino final</b> sin capacidad de paso</p>}
          </div>
          <span className="tarjeta-tipo"><Icono nombre={c.tipo} size={18} />{c.tipo_nombre}</span>
        </article>) };
  });
}

export default function Landing({ onIngresar }) {
  const raiz = useRef(null);
  const { datos, enVivo, cargando, actualizado } = useResumenPublico();

  // Un solo momento de entrada: el titular sube línea a línea; el ciclo se traza al hacer scroll.
  useGSAP(() => {
    if (reducido()) return;
    gsap.from(".hero-linea > span", { yPercent: 105, duration: 1.2, ease: "expo.out", stagger: 0.09, delay: 0.1 });
    gsap.from(".hero-pie > *", { opacity: 0, y: 12, duration: 0.9, ease: "expo.out", stagger: 0.08, delay: 0.55 });
  }, { scope: raiz });

  useGSAP(() => {
    if (!datos || reducido()) return;
    gsap.fromTo(".ciclo-trazo", { strokeDashoffset: 1 }, { strokeDashoffset: 0, ease: "none",
      scrollTrigger: { trigger: ".ciclo-lista", start: "top 70%", end: "bottom 60%", scrub: 0.5 } });
    gsap.utils.toArray(".ciclo-paso").forEach((paso) => {
      gsap.from(paso, { x: -18, duration: 0.9, ease: "expo.out",
        scrollTrigger: { trigger: paso, start: "top 85%", once: true } });
    });
    ScrollTrigger.refresh();
  }, { scope: raiz, dependencies: [datos] });

  const d = datos;
  const hora = actualizado?.toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="lp" ref={raiz}>
      <a className="saltar" href="#contenido">Saltar al contenido</a>
      <header className="lp-nav vidrio">
        <a className="lp-marca" href="#inicio" aria-label="EcoRAEE Cloud, inicio"><Marca /><span>EcoRAEE<em>Cloud</em></span></a>
        <nav aria-label="Secciones">
          <a href="#impacto">Impacto</a><a href="#red">La red</a><a href="#ciclo">El ciclo</a><a href="#flujo">Flujo</a>
        </nav>
        <button className="boton boton-primario boton-chico" onClick={onIngresar}><Icono nombre="entrar" size={18} />Ingresar</button>
      </header>

      <main id="contenido">
        <section className="hero" id="inicio">
          <div className="hero-copia">
            <h1>
              <span className="hero-linea"><span>Cada equipo</span></span>
              <span className="hero-linea"><span>electrónico,</span></span>
              <span className="hero-linea"><span>rastreado hasta</span></span>
              <span className="hero-linea"><span className="acento">su destino final.</span></span>
            </h1>
            <div className="hero-pie">
              <p className="hero-bajada">
                EcoRAEE coordina generadores, centros de acopio, talleres, recicladores y entidades beneficiarias
                en una sola red de economía circular. Cada movimiento queda registrado, con evidencia, desde el registro hasta el cierre.
              </p>
              <div className="hero-acciones">
                <button className="boton boton-primario" onClick={onIngresar}>Ingresar al sistema<Icono nombre="flecha" size={20} /></button>
                <a className="boton boton-vidrio vidrio" href="#impacto">Ver el impacto<Icono nombre="abajo" size={18} /></a>
              </div>
              <p className={`estado-datos ${enVivo ? "vivo" : ""}`} role="status">
                <i aria-hidden="true" />
                <span>{cargando ? "Conectando con la base de datos…"
                  : enVivo ? <>En vivo desde la base demo · {fmt(d.totales.dispositivos)} equipos · <span className="sin-corte">{hora}</span></>
                    : "Instantánea de la base demo (la API no respondió)"}</span>
              </p>
            </div>
          </div>
          {d && <Anillo datos={d} listo={!cargando} />}
          {d && (
            <ul className="etapas-movil" aria-label="Equipos por etapa del ciclo">
              {ETAPAS.map((e) => <li key={e.id} className="vidrio"><b>{fmt(conteoEtapa(d, e))}</b><span>{e.nombre}</span></li>)}
            </ul>
          )}
        </section>

        {d && (
          <>
            <section className="seccion seccion-impacto" id="impacto" aria-labelledby="t-impacto">
              <Banda desde={150} hasta={345} claro className="banda-impacto" />
              <div className="seccion-cabeza">
                <h2 id="t-impacto">Impacto medido, no prometido.</h2>
                <p>Cada porcentaje sale de los registros de la red. Desliza para recorrerlos.</p>
              </div>
              <Carrusel etiqueta="Indicadores de impacto" items={diapositivasImpacto(d)} pestanas />
            </section>

            <section className="seccion seccion-red" id="red" aria-labelledby="t-red">
              <div className="seccion-cabeza">
                <h2 id="t-red">Una red de {fmt(d.totales.organizaciones)} organizaciones.</h2>
                <p>{fmt(d.totales.centros_activos)} centros activos, cada uno con un papel en el ciclo y una capacidad declarada.</p>
              </div>
              <Carrusel etiqueta="Centros de la red" variante="rail" items={tarjetasRed(d)} />
            </section>

            <section className="seccion seccion-ciclo" id="ciclo" aria-labelledby="t-ciclo">
              <div className="seccion-cabeza">
                <h2 id="t-ciclo">Seis etapas. Ninguna se salta.</h2>
                <p>Las reglas viven en la base de datos: valen aunque alguien intente saltarse la aplicación.</p>
              </div>
              <div className="ciclo">
                <svg className="ciclo-linea" viewBox="0 0 40 600" preserveAspectRatio="none" aria-hidden="true">
                  <path className="ciclo-trazo" d="M20 0 C 36 100, 4 200, 20 300 S 36 500, 20 600" pathLength="1" strokeDasharray="1 1" />
                </svg>
                <ol className="ciclo-lista">
                  {ETAPAS.map((e, i) => (
                    <li key={e.id} className="ciclo-paso">
                      <span className="ciclo-num" aria-hidden="true">{i + 1}</span>
                      <div>
                        <h3>{e.nombre}</h3>
                        <p>{e.texto}</p>
                      </div>
                      <span className="ciclo-regla">{e.regla}</span>
                      <span className="ciclo-conteo"><b>{fmt(conteoEtapa(d, e))}</b> equipos hoy</span>
                    </li>
                  ))}
                </ol>
              </div>
            </section>

            <section className="seccion seccion-flujo" id="flujo" aria-labelledby="t-flujo">
              <div className="seccion-cabeza">
                <h2 id="t-flujo">Dónde se atasca la red.</h2>
                <p>La red es un grafo dirigido con capacidades. El flujo máximo y el corte mínimo señalan qué conexión ampliar primero.</p>
              </div>
              <RedFlujo red={d.red || []} centros={d.centros} />
            </section>
          </>
        )}

        <section className="cierre" aria-labelledby="t-cierre">
          <div className="cierre-texto">
            <h2 id="t-cierre">Entra al sistema.</h2>
            <p>Ocho perfiles, cada uno con solo los permisos que necesita. El sistema valida cada operación.</p>
            <ul className="roles">{ROLES.map((r) => <li key={r}>{r}</li>)}</ul>
          </div>
          <button className="boton boton-claro" onClick={onIngresar}>Ingresar al sistema<Icono nombre="flecha" size={20} /></button>
        </section>
      </main>

      <footer className="lp-pie">
        <span><Marca size={22} /> EcoRAEE Cloud</span>
        <span>Proyecto Integrador · Ingeniería en Sistemas de Información · UIDE</span>
        <span>Escenario académico con datos sintéticos de demostración.</span>
      </footer>
    </div>
  );
}
