import { describe, expect, it } from "vitest";
import {
  clavesMedicionesReporte,
  filtrarVariablesReporte,
} from "./reporte-variables";

describe("Tensión RH en reportes", () => {
  it("usa Tensión RH y conserva su valor real en lugar de presentar la antigua RH", () => {
    const variables = filtrarVariablesReporte([
      { clave: "rh", unidad: "g/m²" },
      { clave: "tensionRH", unidad: "g/in" },
      { clave: "peso", unidad: "kg" },
    ]);
    expect(variables.map((variable) => variable.clave)).toEqual(["tensionRH", "peso"]);

    const medicion = { rh: 20, tensionRH: 553, peso: 1810 };
    const claves = clavesMedicionesReporte([medicion]);
    expect(claves).toEqual(["peso", "tensionRH"]);
    expect(claves.map((clave) => medicion[clave as keyof typeof medicion])).toEqual([1810, 553]);
  });

  it("mantiene las demás variables y los valores pendientes sin inventar datos", () => {
    const claves = clavesMedicionesReporte([
      { rh: 20, tensionRH: null, humedad: 6.8 },
      { tensionRH: 300, humedad: null },
    ]);
    expect(claves).toEqual(["humedad", "tensionRH"]);
  });
});
