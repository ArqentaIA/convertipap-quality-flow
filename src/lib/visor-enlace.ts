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

/** Prefijo «k» (clave del enlace) o «p» (obtenida con PIN): el router nunca la lee como número. */
export function parseClaveVisor(value: unknown): string | undefined {
  return typeof value === "string" && /^[kp][0-9a-f]{32}$/.test(value) ? value : undefined;
}

/** Alcance cuyo PIN está en Configuración: la máquina o el monitor. Los carruseles no tienen PIN. */
export function alcanceConPin(s: {
  maquina: string;
  auto?: "1" | undefined;
  v?: "a" | "b" | undefined;
  carrusel?: string | undefined;
}): string | undefined {
  if (s.carrusel) return undefined;
  return s.auto ? `monitor:${s.v ?? "a"}` : `maquina:${s.maquina}`;
}

export type ResultadoPinVisor =
  | { ok: true; clave: string }
  | { ok: false; motivo: "incorrecto" | "bloqueado" };

const almacen = (alcance: string) => `visor_pin:${alcance}`;

/** La pantalla recuerda el acceso obtenido con PIN; deja de servir si el PIN cambia. */
export function leerClaveGuardada(alcance: string | undefined): string | undefined {
  if (!alcance) return undefined;
  try {
    return parseClaveVisor(localStorage.getItem(almacen(alcance)));
  } catch {
    return undefined;
  }
}

export function guardarClave(alcance: string, clave: string): void {
  try {
    localStorage.setItem(almacen(alcance), clave);
  } catch {
    /* sin almacenamiento: vale hasta recargar */
  }
}

export function enlaceVisor(query: string, clave: string | undefined): string {
  return `${VISOR_BASE}/operator-vision?${query}${clave ? `&clave=${clave}` : ""}`;
}
