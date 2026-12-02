import { describe, expect, it } from "vitest";
import { esPosicionCintaValida, validarPosicionesCintas } from "./cintas-posicion";
import { isEditedColumn } from "./report-edits";

describe("posición de cinta editable", () => {
  it("acepta solo enteros de 1 a 350", () => {
    expect(esPosicionCintaValida(1)).toBe(true);
    expect(esPosicionCintaValida("350")).toBe(true);
    expect(esPosicionCintaValida(0)).toBe(false);
    expect(esPosicionCintaValida(351)).toBe(false);
    expect(esPosicionCintaValida("9.5")).toBe(false);
    expect(esPosicionCintaValida("")).toBe(false);
  });
  it("no permite repetir una posición en el mismo corte", () => {
    expect(validarPosicionesCintas([9, 10, 11])).toBeNull();
    expect(validarPosicionesCintas([9, "9", 11])).toContain("C9");
  });
  it("permite intercambiar dos posiciones", () => {
    expect(validarPosicionesCintas([10, 9, 11])).toBeNull();
  });
  it("marca en azul la celda de posición editada", () => {
    expect(isEditedColumn("posicion", "Pos.")).toBe(true);
    expect(isEditedColumn("posicion", "Posición")).toBe(true);
    expect(isEditedColumn("posicion", "Peso (kg)")).toBe(false);
  });
});
