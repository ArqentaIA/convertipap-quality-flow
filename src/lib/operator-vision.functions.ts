import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseClaveVisor } from "@/lib/visor-enlace";

/**
 * Datos en tiempo real para la pantalla kiosko "Operator Vision".
 *
 * La TV / kiosko no inicia sesión: el enlace lleva una clave que se valida aquí.
 * Con sesión, se valida el acceso del usuario a la planta de la máquina.
 * Devuelve un payload minimalista y sin PII sensible — solo lo que el
 * operador debe ver para reaccionar a desviaciones.
 */
export const getOperatorVisionData = createServerFn({ method: "GET" })
  .inputValidator((input: { maquina: string; clave?: string | undefined }) =>
    z
      .object({
        maquina: z
          .string()
          .min(1)
          .max(20)
          .regex(/^[A-Za-z0-9_-]+$/),
        clave: z.string().max(64).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { autorizarVisor } = await import("./visor-enlace.server");
    await autorizarVisor(data.maquina, parseClaveVisor(data.clave));
    const { fetchOperatorVisionData } = await import("./operator-vision.server");
    return await fetchOperatorVisionData(data.maquina);
  });

/** Canjea el PIN de Configuración por el acceso de esa pantalla. Público: el PIN es la credencial. */
export const abrirVisorConPin = createServerFn({ method: "POST" })
  .inputValidator((input: { alcance: string; pin: string }) =>
    z
      .object({
        alcance: z.string().regex(/^(maquina:MP-\d{2}|monitor:[ab]|carrusel:[12])$/),
        pin: z.string().trim().min(1).max(8),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { canjearPinVisor } = await import("./visor-enlace.server");
    return await canjearPinVisor(data.alcance, data.pin);
  });

/** Claves de los enlaces para TV: abren producción sin sesión, solo administradores. */
export const getClavesVisores = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .eq("role", "administrador");
    if (error) throw new Error(error.message);
    if (!data?.length) throw new Error("Solo un administrador puede obtener los enlaces de visores.");
    const { clavesDeEnlaces } = await import("./visor-enlace.server");
    return await clavesDeEnlaces();
  });

export type OperatorVisionData = Awaited<ReturnType<typeof getOperatorVisionData>>;
