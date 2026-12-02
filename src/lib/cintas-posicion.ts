/** Reglas de la posición de cinta (C1…C350) al editar un corte. */
export const POSICION_CINTA_MIN = 1;
export const POSICION_CINTA_MAX = 350;

export function esPosicionCintaValida(valor: unknown): boolean {
  const n = typeof valor === "string" ? (valor.trim() === "" ? NaN : Number(valor)) : Number(valor);
  return Number.isInteger(n) && n >= POSICION_CINTA_MIN && n <= POSICION_CINTA_MAX;
}

/** Devuelve el mensaje de error, o null cuando las posiciones del corte son válidas y no se repiten. */
export function validarPosicionesCintas(posiciones: readonly (string | number)[]): string | null {
  const vistas = new Set<number>();
  for (const p of posiciones) {
    if (!esPosicionCintaValida(p)) return `La posición debe ser un número entero entre ${POSICION_CINTA_MIN} y ${POSICION_CINTA_MAX}.`;
    const n = Number(p);
    if (vistas.has(n)) return `La posición C${n} está repetida en este corte.`;
    vistas.add(n);
  }
  return null;
}
