import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getClavesVisores } from "@/lib/operator-vision.functions";

/** Claves de los enlaces de visores; el servidor solo las entrega a administradores. */
export function useClavesVisores(enabled: boolean) {
  const traer = useServerFn(getClavesVisores);
  return useQuery({ queryKey: ["claves-visores"], queryFn: () => traer(), enabled, staleTime: 5 * 60_000 });
}
