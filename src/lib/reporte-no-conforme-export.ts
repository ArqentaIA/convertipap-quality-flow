import { markWorkbookEdits } from "./report-edits-excel";
// Exportador XLSX del reporte NO CONFORME.
import type { NoConformePayload, NoConformeRow } from "./reporte-no-conforme.functions";
import { fechaHoraMX } from "./format";


const HEADERS = [
  "TURNO",
  "FECHA",
  "CALIDAD",
  "SKU SAP",
  "ROLLO",
  "DEFECTO",
  "ESTATUS",
  "HORA",
  "PB",
  "BT (R457)",
  "a*",
  "b*",
  "PESO ROLLO",
  "ANCHO ÚTIL",
  "MÁQUINA",
  "DESTINO",
] as const;

const NA = "Sin medición";
const fmt = (v: number | null | undefined) => (v === null || v === undefined ? NA : v);

function rowToArr(r: NoConformeRow): (string | number)[] {
  return [
    r.turno,
    r.fechaOperativa,
    r.calidad,
    r.skuSap ?? "—",
    r.rollo,
    r.defecto,
    r.estatus,
    r.hora,
    fmt(r.pb),
    fmt(r.btR457),
    fmt(r.aStar),
    fmt(r.bStar),
    fmt(r.pesoRollo),
    fmt(r.anchoUtil),
    r.maquina,
    r.destino,
  ];
}

function fileBase(payload: NoConformePayload) {
  return `NO_CONFORME_${payload.year}-${String(payload.month).padStart(2, "0")}`;
}

export async function exportReporteNoConformeXLSX(
  payload: NoConformePayload,
  rows: NoConformeRow[],
) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("NO CONFORME");

  // Título
  ws.mergeCells(1, 1, 1, HEADERS.length);
  const title = ws.getCell(1, 1);
  title.value = "SEGUIMIENTO DIARIO A ROLLOS RETENIDOS - PST";
  title.font = { bold: true, size: 14, color: { argb: "FFFFFFFF" } };
  title.alignment = { horizontal: "center", vertical: "middle" };
  title.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
  ws.getRow(1).height = 28;

  // Subtítulo periodo
  ws.mergeCells(2, 1, 2, HEADERS.length);
  const sub = ws.getCell(2, 1);
  sub.value = `Periodo: ${payload.rangoInicio}  →  ${payload.rangoFin}  ·  Generado: ${fechaHoraMX(payload.generadoAt)}`;
  sub.font = { italic: true, size: 10, color: { argb: "FF334155" } };
  sub.alignment = { horizontal: "center" };

  // Headers
  const headerRow = ws.addRow([]);
  headerRow.values = [...HEADERS];
  headerRow.eachCell((c) => {
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF334155" } };
    c.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
  ws.getRow(3).height = 30;

  // Datos: ordenar por FECHA desc y HORA desc (más reciente primero)
  const sorted = [...rows].sort((a, b) => {
    const f = String(b.fechaOperativa).localeCompare(String(a.fechaOperativa));
    if (f !== 0) return f;
    return String(b.hora ?? "").localeCompare(String(a.hora ?? ""));
  });
  sorted.forEach((r) => {
    const row = ws.addRow(rowToArr(r));
    row.eachCell((c, col) => {
      c.alignment = {
        horizontal: col === 6 ? "left" : "center",
        vertical: "middle",
        wrapText: col === 6,
      };
      c.border = {
        top: { style: "hair", color: { argb: "FFE2E8F0" } },
        bottom: { style: "hair", color: { argb: "FFE2E8F0" } },
        left: { style: "hair", color: { argb: "FFE2E8F0" } },
        right: { style: "hair", color: { argb: "FFE2E8F0" } },
      };
    });
    // Colores por estatus
    const colorBg = r.estatus === "NO CONFORME" ? "FFFEE2E2" : "FFFEF9C3";
    const colorTx = r.estatus === "NO CONFORME" ? "FF991B1B" : "FF854D0E";
    const ec = row.getCell(7);
    ec.fill = { type: "pattern", pattern: "solid", fgColor: { argb: colorBg } };
    ec.font = { bold: true, color: { argb: colorTx } };
  });

  const widths = [12, 12, 12, 16, 12, 50, 16, 8, 8, 10, 8, 8, 11, 12, 10, 36];
  widths.forEach((w, i) => (ws.getColumn(i + 1).width = w));
  ws.views = [{ state: "frozen", ySplit: 3 }];

  await markWorkbookEdits(wb);
  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${fileBase(payload)}.xlsx`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

