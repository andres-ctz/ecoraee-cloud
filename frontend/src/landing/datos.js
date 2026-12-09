// Datos de la página principal: GET /publico/resumen (solo agregados, sin autenticación).
import { useEffect, useState } from "react";
import { api } from "../api";
import instantanea from "./instantanea.json";

// Instantánea de la base demo (diciembre 2026) para cuando la API no responde.
// Se muestra siempre etiquetada como instantánea, nunca como dato en vivo.
const INSTANTANEA = instantanea;

export function useResumenPublico() {
  const [estado, setEstado] = useState({ datos: null, enVivo: false, cargando: true, actualizado: null });
  useEffect(() => {
    let vivo = true;
    api("/publico/resumen")
      .then((d) => vivo && setEstado({ datos: d, enVivo: true, cargando: false, actualizado: new Date() }))
      .catch(() => vivo && setEstado({ datos: INSTANTANEA, enVivo: false, cargando: false, actualizado: null }));
    return () => { vivo = false; };
  }, []);
  return estado;
}

// Las nueve etapas del esquema agrupadas en las seis etapas del ciclo que se explican en la página.
export const ETAPAS = [
  { id: "registro", nombre: "Registro", estados: ["REGISTRADO"], texto: "El generador registra cada equipo o lote con un identificador único.", regla: "RN-01" },
  { id: "recepcion", nombre: "Recepción", estados: ["RECOLECTADO"], texto: "Un centro de acopio recibe el lote y verifica lo declarado.", regla: "RN-06" },
  { id: "evaluacion", nombre: "Evaluación", estados: ["EVALUADO"], texto: "Solo un técnico autorizado clasifica: reutilizable, reparable, reciclable o no recuperable.", regla: "RN-02" },
  { id: "tratamiento", nombre: "Tratamiento", estados: ["REACONDICIONAMIENTO", "RECICLAJE", "DISPOSICION"], texto: "Cada equipo sigue la ruta permitida por su clasificación.", regla: "RN-04" },
  { id: "destino", nombre: "Destino", estados: ["ASIGNADO", "VALORIZADO"], texto: "Se asigna a una entidad beneficiaria o se valoriza como material, sin superar la capacidad de la red.", regla: "RN-05" },
  { id: "cierre", nombre: "Cierre", estados: ["CERRADO"], texto: "La trazabilidad se cierra con destino final, fecha de confirmación y evidencia.", regla: "RN-08" },
];

export const conteoEtapa = (datos, etapa) =>
  (datos?.por_estado || []).filter((e) => etapa.estados.includes(e.estado)).reduce((s, e) => s + Number(e.cantidad), 0);

export const fmt = (n, dec = 0) =>
  Number(n || 0).toLocaleString("es-EC", { minimumFractionDigits: dec, maximumFractionDigits: dec });

export const reducido = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
