import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => undefined }));

import { claveAbreMaquina, claveDeAlcance, claveDePin, clavePinAbreMaquina } from "./visor-enlace.server";
import { VISOR_AUSENCIA_MS, alcanceConPin, guardarClave, leerClaveGuardada, parseClaveVisor, pinVisorSchema, pinesDeAccesos } from "./visor-enlace";

describe("Clave dentro del enlace del visor", () => {
  const s = "secreto-de-prueba";
  it("Visor 1 conserva su NIP propio al restaurar o cambiar Monitor A", () => {
    const pines = pinesDeAccesos([
      { monitor_id: "a", access_code: "1111" },
      { monitor_id: "carrusel:1", access_code: "5837" },
    ]);
    expect(pines).toEqual({ "monitor:a": "1111", "carrusel:1": "5837" });
    const clave = claveDePin(s, "carrusel:1", "5837");
    expect(clavePinAbreMaquina(s, clave, "MP-04", { ...pines, "monitor:a": "1234" })).toBe(true);
    expect(clavePinAbreMaquina(s, claveDePin(s, "carrusel:1", "1111"), "MP-04", pines)).toBe(false);
  });
  it("Visor 2 conserva su NIP propio al restaurar o cambiar Monitor B", () => {
    const pines = pinesDeAccesos([
      { monitor_id: "b", access_code: "2222" },
      { monitor_id: "carrusel:2", access_code: "9264" },
    ]);
    expect(pines).toEqual({ "monitor:b": "2222", "carrusel:2": "9264" });
    const clave = claveDePin(s, "carrusel:2", "9264");
    expect(clavePinAbreMaquina(s, clave, "MP-06", { ...pines, "monitor:b": "1234" })).toBe(true);
    expect(clavePinAbreMaquina(s, claveDePin(s, "carrusel:2", "2222"), "MP-06", pines)).toBe(false);
  });
  it("no hereda NIP de monitores si falta el registro propio del carrusel", () => {
    expect(pinesDeAccesos([{ monitor_id: "a", access_code: "1111" }, { monitor_id: "b", access_code: "2222" }]))
      .toEqual({ "monitor:a": "1111", "monitor:b": "2222" });
  });
  it.each(["1", "2"])("el enlace antiguo del carrusel %s no evita el NIP", (id) => {
    const c1 = claveDeAlcance(s, `carrusel:${id}`);
    expect(["MP-04", "MP-05", "MP-06", "MP-01", "MP-10"].map((m) => claveAbreMaquina(s, c1, m)))
      .toEqual([false, false, false, false, false]);
  });
  it.each([["3", "MP-01", "MP-10"]])("carrusel %s conserva enlace y no pide NIP", (id, permitida, excluida) => {
    const clave = claveDeAlcance(s, `carrusel:${id}`);
    expect(claveAbreMaquina(s, clave, permitida!)).toBe(true);
    expect(claveAbreMaquina(s, clave, excluida!)).toBe(false);
    expect(alcanceConPin({ maquina: permitida!, auto: "1", carrusel: id })).toBeUndefined();
  });
  it("el NIP del carrusel 1 abre solo MP-04 y MP-05 y se invalida al cambiar su NIP", () => {
    const c = claveDePin(s, "carrusel:1", "1111");
    expect(["MP-04", "MP-05", "MP-01", "MP-06", "MP-07", "MP-10"].map((m) =>
      clavePinAbreMaquina(s, c, m, { "carrusel:1": "1111" })))
      .toEqual([true, true, false, false, false, false]);
    expect(clavePinAbreMaquina(s, c, "MP-04", { "carrusel:1": "2222" })).toBe(false);
  });
  it("el NIP propio del carrusel 2 abre solo MP-06 y MP-07 y se invalida al cambiarlo", () => {
    const c = claveDePin(s, "carrusel:2", "2222");
    expect(["MP-04", "MP-05", "MP-01", "MP-06", "MP-07", "MP-10"].map((m) =>
      clavePinAbreMaquina(s, c, m, { "carrusel:2": "2222" })))
      .toEqual([false, false, false, true, true, false]);
    expect(clavePinAbreMaquina(s, c, "MP-06", { "carrusel:2": "1111" })).toBe(false);
  });
  it.each(["1", "2"])("carrusel %s admite exactamente cuatro dígitos", (id) => {
    const acepta = (pin: string) => pinVisorSchema.safeParse({ alcance: `carrusel:${id}`, pin }).success;
    expect(["1234", "0123", "123", "12345", "12a4", "", "１２３４"].map(acepta))
      .toEqual([true, true, false, false, false, false, false]);
  });
  it("conserva validación de PIN de máquina de hasta ocho caracteres", () => {
    expect(pinVisorSchema.safeParse({ alcance: "maquina:MP-04", pin: "12345678" }).success).toBe(true);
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
  it("cada pantalla pide el PIN de su máquina o monitor", () => {
    expect(alcanceConPin({ maquina: "MP-04" })).toBe("maquina:MP-04");
    expect(alcanceConPin({ maquina: "MP-06", auto: "1", v: "b" })).toBe("monitor:b");
    expect(alcanceConPin({ maquina: "MP-04", auto: "1", carrusel: "1" })).toBe("carrusel:1");
    expect(alcanceConPin({ maquina: "MP-06", auto: "1", carrusel: "2" })).toBe("carrusel:2");
  });
});
