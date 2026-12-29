import { createHmac, timingSafeEqual } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { VISOR_ALCANCES, VISOR_SIN_ACCESO, alcancesDeMaquina } from "@/lib/visor-enlace";

export function claveDeAlcance(secreto: string, alcance: string): string {
  return "k" + createHmac("sha256", secreto).update(alcance).digest("hex").slice(0, 32);
}

export function claveAbreMaquina(secreto: string, clave: string, maquina: string): boolean {
  const recibida = Buffer.from(clave);
  return alcancesDeMaquina(maquina).some((alcance) => {
    const esperada = Buffer.from(claveDeAlcance(secreto, alcance));
    return esperada.length === recibida.length && timingSafeEqual(esperada, recibida);
  });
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
  if (clave && claveAbreMaquina(await leerSecreto(), clave, maquina)) return;
  if (await sesionPuedeVer(maquina)) return;
  throw new Error(VISOR_SIN_ACCESO);
}

export async function clavesDeEnlaces(): Promise<Record<string, string>> {
  const secreto = await leerSecreto();
  return Object.fromEntries(Object.keys(VISOR_ALCANCES).map((a) => [a, claveDeAlcance(secreto, a)]));
}
