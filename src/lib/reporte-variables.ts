export const CLAVE_RH_ANTERIOR = "rh";
export const CLAVE_TENSION_RH = "tensionRH";

/** Los reportes presentan Tensión RH; la antigua RH permanece sólo en el histórico. */
export function esVariableVisibleEnReporte(clave: string): boolean {
  return clave !== CLAVE_RH_ANTERIOR;
}

export function filtrarClavesVariablesReporte(claves: Iterable<string>): string[] {
  return [...claves].filter(esVariableVisibleEnReporte);
}

export function filtrarVariablesReporte<T extends { clave: string }>(variables: readonly T[]): T[] {
  return variables.filter((variable) => esVariableVisibleEnReporte(variable.clave));
}

export function clavesMedicionesReporte(
  mediciones: readonly Record<string, number | null>[],
): string[] {
  const claves = new Set(mediciones.flatMap((medicion) => Object.keys(medicion)));
  return filtrarClavesVariablesReporte(claves).sort();
}

/** Las descargas con claves técnicas usan la misma etiqueta y unidad de la etiqueta impresa. */
export function encabezadoVariableReporte(clave: string): string {
  return clave === CLAVE_TENSION_RH ? "Tensión RH (g/in)" : clave;
}
