import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { abrirVisorConPin } from "@/lib/operator-vision.functions";

/** Pantalla sin acceso: pide el PIN de Configuración de la máquina o del monitor. */
export function VisorBloqueado({
  maquina,
  alcance,
  onAbierto,
}: {
  maquina: string;
  alcance: string | undefined;
  onAbierto: (clave: string) => void;
}) {
  const [pin, setPin] = useState("");
  const abrir = useServerFn(abrirVisorConPin);
  const nombre = alcance?.startsWith("monitor:")
    ? `Monitor ${alcance.slice(-1).toUpperCase()}`
    : alcance?.startsWith("carrusel:")
      ? `Carrusel ${alcance.slice(-1)}`
      : `Visor ${maquina}`;
  const { mutate, isPending, data, isError } = useMutation({
    mutationFn: (valor: string) => abrir({ data: { alcance: alcance ?? "", pin: valor } }),
    onSuccess: (r) => {
      if (r.ok) onAbierto(r.clave);
      else setPin("");
    },
  });
  const aviso = isError
    ? "No se pudo verificar el PIN. Revise la conexión e intente de nuevo."
    : data && !data.ok
      ? data.motivo === "bloqueado"
        ? "Demasiados intentos. Espere 15 minutos; si continúa, inicie sesión con un usuario de la planta."
        : "PIN incorrecto. Verifique el PIN de esta pantalla en Configuración."
      : null;

  if (!alcance) {
    return (
      <Marco titulo="Este visor necesita su enlace con clave">
        <p className="mt-3 text-base text-muted-foreground">
          Pida a un administrador el enlace vigente del carrusel y ábralo en esta pantalla, o inicie sesión
          con un usuario de la planta.
        </p>
      </Marco>
    );
  }

  return (
    <Marco titulo={`${nombre} · Ingrese el PIN`}>
      <form
        className="mx-auto mt-6 flex max-w-xs flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (pin && !isPending) mutate(pin);
        }}
      >
        <Label htmlFor="visor-pin" className="sr-only">
          PIN de acceso
        </Label>
        <Input
          id="visor-pin"
          type="password"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          maxLength={8}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\s/g, ""))}
          aria-invalid={!!aviso}
          aria-describedby={aviso ? "visor-pin-aviso" : undefined}
          placeholder="••••"
          className="h-14 text-center font-mono text-2xl tracking-widest md:text-2xl"
        />
        <Button type="submit" className="h-12 text-base" disabled={!pin || isPending}>
          {isPending ? "Verificando…" : "Abrir visor"}
        </Button>
        {aviso && (
          <p id="visor-pin-aviso" role="alert" className="text-sm font-medium text-destructive">
            {aviso}
          </p>
        )}
      </form>
      <p className="mt-5 text-sm text-muted-foreground">
        {alcance.startsWith("carrusel:")
          ? `Use el NIP del Monitor ${alcance === "carrusel:1" ? "A" : "B"} registrado en Configuración.`
          : "Es el PIN registrado en Configuración."} Se pide cada vez que se abre esta pantalla.
      </p>
    </Marco>
  );
}

function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-lg text-center">
        <Lock className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
        <h1 className="text-2xl font-bold text-foreground">{titulo}</h1>
        {children}
      </div>
    </main>
  );
}
