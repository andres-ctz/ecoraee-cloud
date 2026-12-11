// Íconos de la página principal: SVG propios, un solo trazo (1.75) y currentColor.
const TRAZOS = {
  izquierda: <path d="M14.5 6 8.5 12l6 6" />,
  derecha: <path d="m9.5 6 6 6-6 6" />,
  flecha: <><path d="M5 12h13" /><path d="m13 6.5 5.5 5.5-5.5 5.5" /></>,
  entrar: <><path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14" /><path d="M4 12h10" /><path d="m10 8 4 4-4 4" /></>,
  abajo: <><path d="M12 5v13" /><path d="m6.5 13 5.5 5.5 5.5-5.5" /></>,
  // Sistema interno
  salir: <><path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10" /><path d="M20 12H10" /><path d="m16 8 4 4-4 4" /></>,
  cerrar: <><path d="m6.5 6.5 11 11" /><path d="m17.5 6.5-11 11" /></>,
  mas: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  subir: <><path d="M12 15V4.5" /><path d="m7.5 9 4.5-4.5L16.5 9" /><path d="M5 15v2.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V15" /></>,
  actualizar: <><path d="M19.5 12a7.5 7.5 0 0 1-13 5.1" /><path d="M4.5 12a7.5 7.5 0 0 1 13-5.1" /><path d="M17.8 3.8v3.4h-3.4" /><path d="M6.2 20.2v-3.4h3.4" /></>,
  ver: <><path d="M2.8 12S6.2 5.5 12 5.5 21.2 12 21.2 12 17.8 18.5 12 18.5 2.8 12 2.8 12Z" /><circle cx="12" cy="12" r="2.8" /></>,
  borrar: <><path d="M4.5 7h15" /><path d="M9.5 7V5h5v2" /><path d="M6.5 7l.8 11.2A2 2 0 0 0 9.3 20h5.4a2 2 0 0 0 2-1.8L17.5 7" /></>,
  ok: <path d="m5.5 12.5 4 4 9-9" />,
  alerta: <><path d="M12 4 2.8 19.5h18.4Z" /><path d="M12 10v4.5" /><path d="M12 17.3v.2" /></>,
  calcular: <><circle cx="6" cy="6.5" r="2.2" /><circle cx="6" cy="17.5" r="2.2" /><circle cx="18" cy="12" r="2.2" /><path d="M8.2 7.2 15.8 11" /><path d="M8.2 16.8 15.8 13" /></>,
  transferir: <><path d="M4 8.5h14" /><path d="m14.5 5 3.5 3.5-3.5 3.5" /><path d="M20 15.5H6" /><path d="M9.5 12 6 15.5 9.5 19" /></>,
  calendario: <><rect x="4" y="5.5" width="16" height="14.5" rx="2.5" /><path d="M4 10h16" /><path d="M8.5 3.5v4" /><path d="M15.5 3.5v4" /></>,
  camion: <><path d="M3.5 6.5h10v10h-10Z" /><path d="M13.5 10h4l3 3.2v3.3h-7" /><circle cx="7.5" cy="17.5" r="1.8" /><circle cx="17" cy="17.5" r="1.8" /></>,
  descargar: <><path d="M12 4.5V15" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M5 15v2.5A2.5 2.5 0 0 0 7.5 20h9a2.5 2.5 0 0 0 2.5-2.5V15" /></>,
  documento: <><path d="M14 3.5H7.5A2.5 2.5 0 0 0 5 6v12a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 18V8.5Z" /><path d="M14 3.5v5h5" /><path d="M8.5 13h7" /><path d="M8.5 16.5h5" /></>,
  externo: <><path d="M13.5 4.5h6v6" /><path d="M19.5 4.5 11 13" /><path d="M17 14v3.5A2.5 2.5 0 0 1 14.5 20h-8A2.5 2.5 0 0 1 4 17.5v-8A2.5 2.5 0 0 1 6.5 7H10" /></>,
  clip: <><path d="m19 11.5-7.2 7.2a4.6 4.6 0 0 1-6.5-6.5l7.6-7.6a3 3 0 0 1 4.3 4.3l-7.4 7.4a1.5 1.5 0 0 1-2.1-2.1l6.7-6.7" /></>,
  // Tipos de centro
  ACOPIO: <><path d="M4 9.5 12 5l8 4.5v9A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5Z" /><path d="M9 20v-6h6v6" /></>,
  REACONDICIONAMIENTO: <><path d="M14.7 6.3a4 4 0 0 0-5.2 5.2L4.5 16.5a1.8 1.8 0 0 0 2.5 2.5l5-5a4 4 0 0 0 5.2-5.2l-2.4 2.4-2.1-.4-.4-2.1Z" /></>,
  RECICLAJE: <><path d="M7.5 9.5 10 5.2a2.3 2.3 0 0 1 4 0l1.2 2" /><path d="m16.8 11 2.3 4a2.3 2.3 0 0 1-2 3.5h-2.6" /><path d="M10.5 18.5H6.9a2.3 2.3 0 0 1-2-3.5l1.4-2.4" /><path d="m13 5.5 2.2 1.7.4-2.7" /><path d="m14.6 16.3-2.1 2.2 2.1 2" /><path d="m4.3 11.1 2 1.5 1.4-2.3" /></>,
  DISPOSICION: <><path d="M12 3.5 19 6v5.5c0 4.2-3 7.6-7 9-4-1.4-7-4.8-7-9V6Z" /><path d="m9 12 2.2 2.2L15.5 10" /></>,
  BENEFICIARIO: <><path d="M12 19.5s-7-4.3-7-9.3A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.2c0 5-7 9.3-7 9.3Z" /></>,
};

export function Icono({ nombre, size = 20, className = "" }) {
  return (
    <svg className={`icono ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {TRAZOS[nombre]}
    </svg>
  );
}

// Marca: un anillo abierto con un punto que entra al ciclo.
export function Marca({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false" className="marca-logo">
      <path d="M26.4 11.2A11 11 0 1 0 27 16" fill="none" stroke="var(--verde)" strokeWidth="4" strokeLinecap="round" />
      <path d="M21 16a5 5 0 1 1-1.5-3.6" fill="none" stroke="var(--cobre)" strokeWidth="3" strokeLinecap="round" />
      <circle cx="26.6" cy="6.4" r="2.6" fill="var(--oro)" />
    </svg>
  );
}
