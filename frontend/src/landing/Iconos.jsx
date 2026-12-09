// Íconos de la página principal: SVG propios, un solo trazo (1.75) y currentColor.
const TRAZOS = {
  izquierda: <path d="M14.5 6 8.5 12l6 6" />,
  derecha: <path d="m9.5 6 6 6-6 6" />,
  flecha: <><path d="M5 12h13" /><path d="m13 6.5 5.5 5.5-5.5 5.5" /></>,
  entrar: <><path d="M14 4h3.5A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5H14" /><path d="M4 12h10" /><path d="m10 8 4 4-4 4" /></>,
  abajo: <><path d="M12 5v13" /><path d="m6.5 13 5.5 5.5 5.5-5.5" /></>,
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
