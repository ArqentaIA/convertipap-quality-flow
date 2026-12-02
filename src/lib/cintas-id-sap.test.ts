import { describe, expect, it } from "vitest";
import { idSapCambiado, validarIdSapEditado } from "./cintas-id-sap";
import { isEditedColumn } from "./report-edits";

describe("corrección del N.º de ID SAP de cintas", () => {
  it("acepta hasta 10 caracteres y rechaza más", () => {
    expect(validarIdSapEditado("1234567890", "0987654321")).toBeNull();
    expect(validarIdSapEditado("1234567890", "12345678901")).toMatch(/máximo 10/);
  });
  it("no permite dejar vacío un ID SAP ya registrado", () => {
    expect(validarIdSapEditado("1234567890", "  ")).toMatch(/vacío/);
    expect(validarIdSapEditado(null, "")).toBeNull();
  });
  it("detecta el cambio solo cuando el valor difiere", () => {
    expect(idSapCambiado("ABC123", " abc123 ")).toBe(false);
    expect(idSapCambiado("ABC123", "ABC124")).toBe(true);
    expect(idSapCambiado(null, "")).toBe(false);
  });
  it("marca en azul la columna ID SAP y no otras", () => {
    expect(isEditedColumn("lote_logistico_pza", "ID SAP")).toBe(true);
    expect(isEditedColumn("lote_logistico_pza", "SKU SAP")).toBe(false);
  });
});
