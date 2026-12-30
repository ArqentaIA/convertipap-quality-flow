import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => undefined }));

import { claveAbreMaquina, claveDeAlcance, claveDePin, clavePinAbreMaquina, pinesConCarruseles } from "./visor-enlace.server";
import { VISOR_AUSENCIA_MS, alcanceConPin, guardarClave, leerClaveGuardada, parseClaveVisor } from "./visor-enlace";

describe("Clave dentro del enlace del visor", () => {
  const s = "secreto-de-prueba";
  it("abre solo las máquinas de su propio enlace", () => {
    const c1 = claveDeAlcance(s, "carrusel:3");
    expect(["MP-04", "MP-05", "MP-06", "MP-01", "MP-10"].map((m) => claveAbreMaquina(s, c1, m)))
      .toEqual([true, true, true, true, false]);
  });
  it("rechaza una clave inventada o de otro secreto", () => {
    expect(claveAbreMaquina(s, "k" + "0".repeat(32), "MP-04")).toBe(false);
    expect(claveAbreMaquina("otro", claveDeAlcance(s, "monitor:a"), "MP-04")).toBe(false);
    expect(parseClaveVisor("1234")).toBeUndefined();
    expect(parseClaveVisor(claveDeAlcance(s, "monitor:a"))).toBe(claveDeAlcance(s, "monitor:a"));
  });
  it("el PIN abre solo su máquina y deja de servir al cambiarlo", () => {
    const pines = { "maquina:MP-04": "1111", "maquina:MP-05": "1111" };
    const c = claveDePin(s, "maquina:MP-04", "1111");
    expect(clavePinAbreMaquina(s, c, "MP-04", pines)).toBe(true);
    expect(clavePinAbreMaquina(s, c, "MP-05", pines)).toBe(false);
    expect(clavePinAbreMaquina(s, c, "MP-04", { "maquina:MP-04": "2222" })).toBe(false);
    expect(clavePinAbreMaquina(s, c, "MP-04", {})).toBe(false);
  });
  it("un enlace de máquina con clave ya no evita el PIN", () => {
    expect(claveAbreMaquina(s, claveDeAlcance(s, "maquina:MP-04"), "MP-04")).toBe(false);
  });
  it.each(["a", "b"])("el enlace anterior del monitor %s no evita el PIN", (id) => {
    expect(claveAbreMaquina(s, claveDeAlcance(s, `monitor:${id}`), "MP-04")).toBe(false);
  });
  it.each(["a", "b"])("el PIN del monitor %s mantiene acceso durante la rotación", (id) => {
    const alcance = `monitor:${id}`;
    const pines = { [alcance]: "1234" };
    const c = claveDePin(s, alcance, "1234");
    expect(["MP-01", "MP-04", "MP-05", "MP-06", "MP-07"].map((m) => clavePinAbreMaquina(s, c, m, pines)))
      .toEqual([true, true, true, true, true]);
    expect(clavePinAbreMaquina(s, c, "MP-10", pines)).toBe(false);
    expect(clavePinAbreMaquina(s, c, "MP-04", { [alcance]: "5678" })).toBe(false);
  });
  it.each(["maquina:MP-04", "monitor:a", "monitor:b", "carrusel:1", "carrusel:2"])("%s conserva acceso al recargar y pide PIN tras un apagado", (alcance) => {
    const m = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    });
    const c = claveDePin(s, alcance, "1111");
    guardarClave(alcance, c, 1_000_000);
    expect(leerClaveGuardada(alcance, 1_000_000 + 5_000)).toBe(c);
    expect(leerClaveGuardada(alcance, 1_000_000 + VISOR_AUSENCIA_MS + 1)).toBeUndefined();
    vi.unstubAllGlobals();
  });
  it.each([["1", "a", "1111", [false, true, true, false, false, false]], ["2", "b", "2222", [false, false, false, true, true, false]]] as const)("carrusel %s usa NIP de %s y solo abre su secuencia", (id, monitor, pin, esperado) => {
    const pines = pinesConCarruseles({ "monitor:a": "1111", "monitor:b": "2222" });
    expect(pines[`carrusel:${id}`]).toBe(pines[`monitor:${monitor}`]);
    const clave = claveDePin(s, `carrusel:${id}`, pin);
    expect(["MP-01", "MP-04", "MP-05", "MP-06", "MP-07", "MP-10"].map(m => clavePinAbreMaquina(s, clave, m, pines))).toEqual(esperado);
    expect(claveAbreMaquina(s, claveDeAlcance(s, `carrusel:${id}`), id === "1" ? "MP-04" : "MP-06")).toBe(false);
    expect(clavePinAbreMaquina(s, clave, id === "1" ? "MP-04" : "MP-06", pinesConCarruseles({ [`monitor:${monitor}`]: "9999" }))).toBe(false);
  });
  it("cada pantalla pide el PIN de su máquina o monitor", () => {
    expect(alcanceConPin({ maquina: "MP-04" })).toBe("maquina:MP-04");
    expect(alcanceConPin({ maquina: "MP-06", auto: "1", v: "b" })).toBe("monitor:b");
    expect(alcanceConPin({ maquina: "MP-04", auto: "1", carrusel: "1" })).toBe("carrusel:1");
    expect(alcanceConPin({ maquina: "MP-06", auto: "1", carrusel: "2" })).toBe("carrusel:2");
    expect(alcanceConPin({ maquina: "MP-01", auto: "1", carrusel: "3" })).toBeUndefined();
  });
});
