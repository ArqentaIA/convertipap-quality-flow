import type { ReporteFueraTurno } from "./reporte-fuera-turno.functions";
import { fechaCortoMX, horaMX } from "./format";
import { clavesMedicionesReporte, encabezadoVariableReporte } from "./reporte-variables";

export async function exportReporteFueraTurno(data: ReporteFueraTurno) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const keys = clavesMedicionesReporte(data.rows.map((r) => r.mediciones));
  const headers = ["N.º Rollo", "Fecha de captura", "Hora de captura", "Fecha de muestreo", "Hora de muestreo", "Máquina", "Turno declarado", "Producto", "SKU SAP", "Capturado por", "Operador", "Analista", "Estatus", "Motivo", ...keys.map(encabezadoVariableReporte)];
  const rows = data.rows.map((r) => [r.rollo, fechaCortoMX(r.capturadoAt), horaMX(r.capturadoAt), fechaCortoMX(r.muestreoAt), horaMX(r.muestreoAt), r.maquina, r.turno, r.producto, r.skuSap ?? "—", r.capturadoPor, r.operador, r.analista, r.estatus, r.motivo, ...keys.map((k) => r.mediciones[k] ?? "—")]);
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  ws["!cols"] = headers.map((h) => ({ wch: h === "Motivo" ? 50 : 22 }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: rows.length, c: headers.length - 1 } }) };
  XLSX.utils.book_append_sheet(wb, ws, "Capturas fuera de turno");
  XLSX.writeFile(wb, `Capturas_fuera_turno_${data.periodo}.xlsx`);
}