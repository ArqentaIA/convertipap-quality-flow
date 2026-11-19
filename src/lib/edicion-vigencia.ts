/** Solo las capturas expresamente normales carecen de vencimiento. */
export function edicionVigente(capturadoAt: string | null, fueraDeTurno: boolean | null, now = Date.now()) {
  if (fueraDeTurno === false) return true;
  if (!capturadoAt) return false;
  const captured = Date.parse(capturadoAt);
  return Number.isFinite(captured) && now <= captured + 36 * 3600000;
}