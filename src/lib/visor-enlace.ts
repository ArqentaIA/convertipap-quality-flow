import { VISION_CAROUSELS } from "@/lib/operator-vision-carousel";
import { z } from "zod";

/** Solo los carruseles 1/2 requieren exactamente cuatro dígitos; otros visores conservan su validación. */
export const pinVisorSchema = z.object({
  alcance: z.string().regex(/^(maquina:MP-\d{2}|carrusel:[12])$/),
  pin: z.string().trim().min(1).max(8),
}).superRefine(({ alcance, pin }, ctx) => {
  if (alcance.startsWith("carrusel:") && !/^\d{4}$/.test(pin)) {
    ctx.addIssue({ code: "custom", path: ["pin"], message: "Ingrese un NIP de cuatro dígitos." });
  }
});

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

/** NIP propios de los carruseles 1/2; los monitores A/B no usan NIP. */
export function pinesDeAccesos(rows: readonly { monitor_id: string; access_code: string }[]): Record<string, string> {
  return Object.fromEntries(rows.flatMap((r) => {
    if (r.monitor_id === "carrusel:1" || r.monitor_id === "carrusel:2") return [[r.monitor_id, r.access_code]];
    return [];
  }));
}

/** Máquinas y carruseles 1/2 piden NIP; monitores A/B y carrusel 3 abren solos con la clave del enlace. */
export function alcanceConPin(s: {
  maquina: string;
  auto?: "1" | undefined;
  v?: "a" | "b" | undefined;
  carrusel?: string | undefined;
}): string | undefined {
  if (s.carrusel) return s.carrusel === "1" || s.carrusel === "2" ? `carrusel:${s.carrusel}` : undefined;
  return s.auto ? undefined : `maquina:${s.maquina}`;
}

export type ResultadoPinVisor =
  | { ok: true; clave: string }
  | { ok: false; motivo: "incorrecto" | "bloqueado" };

const almacen = (alcance: string) => `visor_pin:${alcance}`;
/** Sin señales de vida por este tiempo, la pantalla se apagó o se cerró: se pide el PIN otra vez. */
export const VISOR_AUSENCIA_MS = 2 * 60_000;
export const VISOR_LATIDO_MS = 20_000;

/**
 * Acceso con PIN de esta sesión del navegador. sessionStorage se borra al cerrarlo; la hora del
 * último latido cubre los navegadores que restauran la pestaña después de un apagado.
 */
export function leerClaveGuardada(alcance: string | undefined, ahora = Date.now()): string | undefined {
  if (!alcance) return undefined;
  try {
    const [clave, visto] = (sessionStorage.getItem(almacen(alcance)) ?? "").split("|");
    if (!(Math.abs(ahora - Number(visto)) <= VISOR_AUSENCIA_MS)) return undefined;
    return parseClaveVisor(clave);
  } catch {
    return undefined;
  }
}

/** Guarda el acceso; se repite como latido mientras el visor sigue abierto. */
export function guardarClave(alcance: string, clave: string, ahora = Date.now()): void {
  try {
    sessionStorage.setItem(almacen(alcance), `${clave}|${ahora}`);
  } catch {
    /* sin almacenamiento: vale hasta recargar */
  }
}

/** Monitores A/B y carrusel 3 abren en automático con la clave de su enlace, sin NIP. */
export function tieneEnlaceConClave(alcance: string): boolean {
  return alcance === "monitor:a" || alcance === "monitor:b" || alcance === "carrusel:3";
}

export function enlaceVisor(query: string, clave: string | undefined): string {
  return `${VISOR_BASE}/operator-vision?${query}${clave ? `&clave=${clave}` : ""}`;
}
