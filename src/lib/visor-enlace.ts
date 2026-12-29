import { VISION_CAROUSELS } from "@/lib/operator-vision-carousel";

export const VISOR_BASE = "https://www.convertipap.site";
/** Mensaje con el que el servidor rechaza un visor sin clave válida ni sesión. */
export const VISOR_SIN_ACCESO = "VISOR_SIN_ACCESO";

const TODAS = ["MP-01", "MP-04", "MP-05", "MP-06", "MP-07"] as const;

/** Cada enlace tiene su propia clave, que solo abre las máquinas de ese enlace. */
export const VISOR_ALCANCES: Record<string, readonly string[]> = {
  ...Object.fromEntries(TODAS.map((m) => [`maquina:${m}`, [m]])),
  "monitor:a": TODAS,
  "monitor:b": TODAS,
  ...Object.fromEntries(Object.entries(VISION_CAROUSELS).map(([id, ms]) => [`carrusel:${id}`, ms])),
};

export function alcancesDeMaquina(maquina: string): string[] {
  return Object.keys(VISOR_ALCANCES).filter((a) => VISOR_ALCANCES[a]?.includes(maquina));
}

/** Prefijo «k»: evita que el router interprete la clave como número. */
export function parseClaveVisor(value: unknown): string | undefined {
  return typeof value === "string" && /^k[0-9a-f]{32}$/.test(value) ? value : undefined;
}

export function enlaceVisor(query: string, clave: string | undefined): string {
  return `${VISOR_BASE}/operator-vision?${query}${clave ? `&clave=${clave}` : ""}`;
}
