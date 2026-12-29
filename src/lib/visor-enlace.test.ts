import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => undefined }));

import { claveAbreMaquina, claveDeAlcance } from "./visor-enlace.server";
import { parseClaveVisor } from "./visor-enlace";

describe("Clave dentro del enlace del visor", () => {
  const s = "secreto-de-prueba";
  it("abre solo las máquinas de su propio enlace", () => {
    const mp04 = claveDeAlcance(s, "maquina:MP-04");
    expect(claveAbreMaquina(s, mp04, "MP-04")).toBe(true);
    expect(claveAbreMaquina(s, mp04, "MP-05")).toBe(false);
    const c1 = claveDeAlcance(s, "carrusel:1");
    expect(["MP-04", "MP-05", "MP-06", "MP-01", "MP-10"].map((m) => claveAbreMaquina(s, c1, m)))
      .toEqual([true, true, false, false, false]);
  });
  it("rechaza una clave inventada o de otro secreto", () => {
    expect(claveAbreMaquina(s, "k" + "0".repeat(32), "MP-04")).toBe(false);
    expect(claveAbreMaquina("otro", claveDeAlcance(s, "monitor:a"), "MP-04")).toBe(false);
    expect(parseClaveVisor("1234")).toBeUndefined();
    expect(parseClaveVisor(claveDeAlcance(s, "monitor:a"))).toBe(claveDeAlcance(s, "monitor:a"));
  });
});
