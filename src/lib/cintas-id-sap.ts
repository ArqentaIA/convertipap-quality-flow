/** Reglas del N.º de ID SAP de una cinta al corregirlo desde «Editar cintas». */
export const ID_SAP_MAX = 10;

export const normalizarIdSap = (valor: string | null | undefined): string => (valor ?? "").trim().toUpperCase();

/** Devuelve el mensaje de error o null. Un ID SAP ya registrado no puede quedar vacío. */
export function validarIdSapEditado(anterior: string | null | undefined, nuevo: string): string | null {
  const limpio = normalizarIdSap(nuevo);
  if (limpio.length > ID_SAP_MAX) return `El N.º de ID SAP admite máximo ${ID_SAP_MAX} caracteres.`;
  if (!limpio && normalizarIdSap(anterior)) return "Capture el N.º de ID SAP; no puede quedar vacío.";
  return null;
}

export const idSapCambiado = (anterior: string | null | undefined, nuevo: string): boolean =>
  normalizarIdSap(nuevo) !== (anterior ?? "").trim();
