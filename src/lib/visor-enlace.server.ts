import { createHmac, timingSafeEqual } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { VISOR_ALCANCES, VISOR_SIN_ACCESO, alcancesDeMaquina, tieneEnlaceConClave, type ResultadoPinVisor } from "@/lib/visor-enlace";

export function claveDeAlcance(secreto: string, alcance: string): string {
  return "k" + createHmac("sha256", secreto).update(alcance).digest("hex").slice(0, 32);
}

export function claveAbreMaquina(secreto: string, clave: string, maquina: string): boolean {
  return alcancesDeMaquina(maquina)
    .filter(tieneEnlaceConClave)
    .some((alcance) => iguales(claveDeAlcance(secreto, alcance), clave));
}

function iguales(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Clave que recibe la pantalla tras el PIN. Incluye el PIN: al cambiarlo, deja de servir. */
export function claveDePin(secreto: string, alcance: string, pin: string): string {
  return "p" + createHmac("sha256", secreto).update(`pin|${alcance}|${pin}`).digest("hex").slice(0, 32);
}

export function clavePinAbreMaquina(
  secreto: string,
  clave: string,
  maquina: string,
  pines: Record<string, string>,
): boolean {
  return alcancesDeMaquina(maquina).some((alcance) => {
    const pin = pines[alcance];
    return !!pin && iguales(claveDePin(secreto, alcance, pin), clave);
  });
}

/** PIN vigentes de Configuración, por alcance (máquina o monitor). */
async function leerPines(): Promise<Record<string, string>> {
  const [maqs, codigos, monitores] = await Promise.all([
    supabaseAdmin.from("maquinas").select("id, codigo"),
    supabaseAdmin.from("maquina_access_codes").select("maquina_id, access_code"),
    supabaseAdmin.from("monitor_access_codes").select("monitor_id, access_code"),
  ]);
  const fallo = maqs.error ?? codigos.error ?? monitores.error;
  if (fallo) throw new Error(fallo.message);
  const codigoDe = new Map((maqs.data ?? []).map((m) => [m.id, m.codigo]));
  const pines = Object.fromEntries([
    ...(codigos.data ?? []).map((c) => [`maquina:${codigoDe.get(c.maquina_id)}`, c.access_code]),
    ...(monitores.data ?? []).map((m) => [`monitor:${m.monitor_id}`, m.access_code]),
  ]);
  return pinesConCarruseles(pines);
}

/** Reutiliza los NIP de A/B sin ampliar las máquinas autorizadas de cada carrusel. */
export function pinesConCarruseles(pines: Record<string, string>): Record<string, string> {
  const resultado = { ...pines };
  for (const [carrusel, monitor] of [["1", "a"], ["2", "b"]] as const) {
    const pin = pines[`monitor:${monitor}`];
    if (pin) resultado[`carrusel:${carrusel}`] = pin;
  }
  return resultado;
}

/** Verifica el PIN con límite de intentos; solo los fallidos cuentan. */
export async function canjearPinVisor(alcance: string, pin: string): Promise<ResultadoPinVisor> {
  const porPantalla = `visor:${alcance}:${getRequestHeader("cf-connecting-ip") ?? "none"}`;
  const porVisor = `visor-dia:${alcance}`;
  for (const [_key, _limit, _window] of [
    [porPantalla, 5, "15 minutes"],
    [porVisor, 30, "1 day"],
  ] as const) {
    const { data, error } = await supabaseAdmin.rpc("take_sign_in_attempt", { _key, _limit, _window });
    if (error) throw new Error(error.message);
    if (data !== true) return { ok: false, motivo: "bloqueado" };
  }
  const guardado = (await leerPines())[alcance];
  if (!guardado || !iguales(guardado, pin)) return { ok: false, motivo: "incorrecto" };
  const [borrado, devuelto] = await Promise.all([
    supabaseAdmin.from("sign_in_attempts").delete().eq("key", porPantalla),
    supabaseAdmin.rpc("return_sign_in_attempt", { _key: porVisor }),
  ]);
  const fallo = borrado.error ?? devuelto.error;
  if (fallo) console.error("No se liberaron los intentos del visor", fallo.message);
  return { ok: true, clave: claveDePin(await leerSecreto(), alcance, guardado) };
}

async function leerSecreto(): Promise<string> {
  const { data, error } = await supabaseAdmin
    .from("cron_secrets")
    .select("valor")
    .eq("nombre", "visor_enlaces")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data?.valor) throw new Error("Clave de visores no configurada");
  return data.valor;
}

/** Sesión válida con rol y con acceso a la planta de la máquina. */
async function sesionPuedeVer(maquina: string): Promise<boolean> {
  const token = getRequestHeader("authorization")?.replace(/^Bearer /, "");
  if (!token) return false;
  const { data: auth, error: eAuth } = await supabaseAdmin.auth.getUser(token);
  const uid = auth?.user?.id;
  if (eAuth || !uid) return false;
  const [roles, plantas, maq] = await Promise.all([
    supabaseAdmin.from("user_roles").select("role").eq("user_id", uid),
    supabaseAdmin.from("user_plantas").select("planta_id").eq("user_id", uid),
    supabaseAdmin.from("maquinas").select("planta_id").eq("codigo", maquina).maybeSingle(),
  ]);
  const fallo = roles.error ?? plantas.error ?? maq.error;
  if (fallo) throw new Error(fallo.message);
  const misRoles = (roles.data ?? []).map((r) => r.role);
  if (misRoles.length === 0 || !maq.data) return false;
  if (misRoles.includes("administrador") || misRoles.includes("gerente_general")) return true;
  const mias = (plantas.data ?? []).map((p) => p.planta_id);
  return mias.length === 0 || mias.includes(maq.data.planta_id);
}

export async function autorizarVisor(maquina: string, clave: string | undefined): Promise<void> {
  if (clave) {
    const secreto = await leerSecreto();
    const abre = clave.startsWith("p")
      ? clavePinAbreMaquina(secreto, clave, maquina, await leerPines())
      : claveAbreMaquina(secreto, clave, maquina);
    if (abre) return;
  }
  if (await sesionPuedeVer(maquina)) return;
  throw new Error(VISOR_SIN_ACCESO);
}

export async function clavesDeEnlaces(): Promise<Record<string, string>> {
  const secreto = await leerSecreto();
  return Object.fromEntries(Object.keys(VISOR_ALCANCES).filter(tieneEnlaceConClave).map((a) => [a, claveDeAlcance(secreto, a)]));
}
