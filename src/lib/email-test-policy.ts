// Reglas del envío de correo de prueba (sin dependencias de servidor).

/** Solo el rol administrador puede lanzar un correo de prueba. */
export function puedeEnviarCorreoPrueba(roles: readonly string[]): boolean {
  return roles.includes("administrador");
}

/** Neutraliza HTML para que el mensaje se envíe siempre como texto. */
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
