import { describe, expect, it } from "vitest";
import { escaparHtml, puedeEnviarCorreoPrueba } from "./email-test-policy";

describe("correo de prueba", () => {
  it("solo el administrador puede enviarlo", () => {
    expect(puedeEnviarCorreoPrueba(["administrador"])).toBe(true);
    expect(puedeEnviarCorreoPrueba(["capturista", "calidad", "gerente_general"])).toBe(false);
    expect(puedeEnviarCorreoPrueba([])).toBe(false);
  });

  it("el mensaje no puede insertar HTML", () => {
    expect(escaparHtml(`<a href="x">clic</a> & 'y'`)).toBe(
      "&lt;a href=&quot;x&quot;&gt;clic&lt;/a&gt; &amp; &#39;y&#39;",
    );
  });
});
