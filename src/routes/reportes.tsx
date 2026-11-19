import { downloadStyledWorkbook } from "@/lib/report-edits-excel";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { AppLayout } from "@/components/layout/AppLayout";
import { SessionGate } from "@/components/SessionGate";
import { FileSpreadsheet, TrendingUp, TrendingDown, CalendarRange } from "lucide-react";
import { RangoSelector, MESES, rangoLabel, rangoToFreq, type Rango } from "@/components/qc/RangoSelector";
import { useLabFilter, LAB_LABEL } from "@/lib/lab";
import { getReportes } from "@/lib/reportes.functions";
import { useAuth } from "@/lib/auth";
import { getProduccionCentro } from "@/lib/produccion-centro.functions";
import { exportProduccionXLSX } from "@/lib/produccion-centro-export";
import { getReporteMensual } from "@/lib/reporte-mensual.functions";
import { exportReporteMensualXLSX } from "@/lib/reporte-mensual-export";
import {
  exportReporteTurnoXLSX,
  filterCentroByTurnoFecha,
} from "@/lib/reporte-turno-export";
import { getConsolidado } from "@/lib/consolidado.functions";
import { exportConsolidadoXLSX } from "@/lib/consolidado-export";
import { getReporteProduccionMes } from "@/lib/reporte-produccion-mes.functions";
import { exportReporteProduccionMesXLSX } from "@/lib/reporte-produccion-mes-export";
import { getReporteNoConforme, type NoConformeRow } from "@/lib/reporte-no-conforme.functions";
import {
  exportReporteNoConformeXLSX,
} from "@/lib/reporte-no-conforme-export";
import { ReportesCintasSection } from "@/components/reportes/ReportesCintas";
import { usePlantaEfectivaCodigo } from "@/hooks/usePlantasPermitidas";
import { ReporteFueraTurnoSection } from "@/components/reportes/ReporteFueraTurno";
import { ReporteBobinasEditadasSection } from "@/components/reportes/ReporteBobinasEditadas";



export const Route = createFileRoute("/reportes")({
  head: () => ({ meta: [
    { title: "Reportes de producción y calidad | Convertipap" },
    { name: "description", content: "Reportes de producción, calidad y cortes de bobina de Convertipap por periodo y planta." },
    { property: "og:title", content: "Reportes de producción y calidad | Convertipap" },
    { property: "og:description", content: "Consulta y exportación de reportes de producción y calidad por periodo y planta." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: ReportesGate,
  ssr: false,
  errorComponent: ({ error }) => (
    <AppLayout title="Reportes e Indicadores">
      <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
        No se pudieron cargar los reportes: {(error as Error).message}
      </div>
    </AppLayout>
  ),
});

function ReportesGate() {
  return (
    <SessionGate>
      <ReportesPage />
    </SessionGate>
  );
}

// ── Premium unified styling tokens — tonos azules + fondo "libreta" ──
const CARD_CLS =
  "relative overflow-hidden rounded-2xl border border-sky-200/70 p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_10px_30px_-15px_rgba(30,64,175,0.20)] ring-1 ring-sky-100 transition-shadow hover:shadow-[0_1px_2px_rgba(15,23,42,0.05),0_20px_44px_-18px_rgba(30,64,175,0.28)] before:absolute before:inset-y-0 before:left-0 before:w-[3px] before:bg-gradient-to-b before:from-sky-500 before:via-blue-500 before:to-indigo-500 bg-gradient-to-br from-sky-50 via-white to-blue-50 [background-image:linear-gradient(135deg,rgba(224,242,254,0.85),rgba(255,255,255,0.95)_45%,rgba(219,234,254,0.85)),repeating-linear-gradient(to_bottom,transparent_0,transparent_31px,rgba(59,130,246,0.10)_31px,rgba(59,130,246,0.10)_32px)] [background-size:100%_100%,100%_32px] [background-attachment:local]";
const FILTER_PANEL_CLS =
  "mt-4 flex flex-col gap-2 rounded-xl border border-sky-200/70 bg-white/75 p-3.5 shadow-sm backdrop-blur-sm ring-1 ring-white/60";
const FILTER_LABEL_CLS =
  "text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700/80";
const XLSX_BTN_CLS =
  "inline-flex items-center gap-2 rounded-lg border border-[#16A34A]/30 bg-gradient-to-b from-[#16A34A]/10 to-[#16A34A]/5 px-3.5 py-1.5 text-xs font-semibold text-[#16A34A] shadow-sm transition-all hover:from-[#16A34A]/20 hover:to-[#16A34A]/10 hover:shadow-md active:scale-[0.98] disabled:opacity-50";


// Convierte (rango, mesesSel) a un par ISO start/end.
function computeWindow(rango: Rango, mesesSel: number[]): { start: string; end: string } {
  const now = new Date();
  const end = new Date(now);
  let start = new Date(now);
  if (rango === "turno" || rango === "dia") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (rango === "semana") {
    start = new Date(now.getTime() - 7 * 86400000);
  } else if (rango === "mes") {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (rango === "año") {
    start = new Date(now.getFullYear(), 0, 1);
  } else {
    // custom: del primer mes seleccionado al fin del último
    if (mesesSel.length === 0) {
      start = new Date(now.getFullYear(), 0, 1);
    } else {
      const sorted = [...mesesSel].sort((a, b) => a - b);
      start = new Date(now.getFullYear(), sorted[0], 1);
      const lastM = sorted[sorted.length - 1];
      end.setFullYear(now.getFullYear(), lastM + 1, 1);
      end.setHours(0, 0, 0, 0);
    }
  }
  return { start: start.toISOString(), end: end.toISOString() };
}

const reportesQueryOptions = (start: string, end: string, planta: string | null) =>
  queryOptions({
    queryKey: ["reportes", start, end, planta],
    queryFn: () => getReportes({ data: { start, end, planta } }),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });


async function descargarXLSX(
  nombre: string,
  hojas: { sheet: string; rows: Record<string, string | number>[] }[],
) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  for (const h of hojas) {
    const ws = XLSX.utils.json_to_sheet(h.rows);
    XLSX.utils.book_append_sheet(wb, ws, h.sheet.slice(0, 31));
  }
  await downloadStyledWorkbook(wb, `${buildFileName(nombre)}.xlsx`);
}

function buildFileName(nombre: string) {
  const safe = nombre.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "").toLowerCase();
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const fecha = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hora = `${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
  return `${safe}_${fecha}_${hora}`;
}



function ReportesPage() {
  const plantaActiva = usePlantaEfectivaCodigo();
  const auth = useAuth();
  const [rango, setRango] = useState<Rango>("semana");
  const [mesesSel, setMesesSel] = useState<number[]>(MESES.map((_, i) => i));
  const periodo = rangoLabel(rango, mesesSel);
  const freq = rangoToFreq(rango);
  const labFilter = useLabFilter();
  const { start, end } = useMemo(() => computeWindow(rango, mesesSel), [rango, mesesSel]);

  const reportesQuery = useQuery({
    ...reportesQueryOptions(start, end, plantaActiva),
    enabled: !!auth.session?.access_token,
    retry: false,
  });
  const payload = reportesQuery.data;

  // Filtrado por laboratorio
  const datasetsFiltrados = useMemo(() => {
    const out: Record<string, { sheet: string; rows: Record<string, string | number>[] }[]> = {};
    for (const [nombre, hojas] of Object.entries(payload?.datasets ?? {})) {
      out[nombre] = hojas.map((h) => ({
        ...h,
        rows: h.rows.filter((row) => {
          const maq = typeof row.maquina === "string" ? row.maquina : null;
          if (!maq) return true;
          return labFilter.isMachineAllowed(maq);
        }),
      }));
    }
    return out;
  }, [payload, labFilter]);

  const plantasPerf = useMemo(
    () => payload?.desempenoPlanta ?? [],
    [payload],
  );

  if (reportesQuery.error) {
    return (
      <AppLayout title="Reportes e Indicadores">
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          No se pudieron cargar los reportes: {reportesQuery.error.message}
        </div>
      </AppLayout>
    );
  }

  if (reportesQuery.isLoading || !payload) {
    return (
      <AppLayout title="Reportes e Indicadores">
        <div className="rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">Cargando reportes…</div>
      </AppLayout>
    );
  }

  return (
    <AppLayout title="Reportes e Indicadores">
      <div className="space-y-6">
        {labFilter.lab && (
          <div className="rounded-md border border-primary/40 bg-primary/5 px-4 py-2 text-xs text-primary">
            Mostrando solo datos de <strong>{LAB_LABEL[labFilter.lab]}</strong>
            {labFilter.allowedMachineCodes && ` (${labFilter.allowedMachineCodes.join(", ")})`}.
          </div>
        )}



        <ReporteConsolidadoItem enabled={!!auth.session?.access_token} />

        <ReporteProduccionMesItem enabled={!!auth.session?.access_token} />

        <ReporteNoConformeItem enabled={!!auth.session?.access_token} />
        <ReporteFueraTurnoSection enabled={!!auth.session?.access_token} />
        <ReporteBobinasEditadasSection />

        <ReporteGeneralItem enabled={!!auth.session?.access_token} />

        {auth.canAccess("pesaje_cintas") && <ReportesCintasSection />}





      </div>

    </AppLayout>
  );
}

// ─────────────────────────────────────────────────────────────────
// Reporte de Producción — generador XLSX con filtros propios
// ─────────────────────────────────────────────────────────────────
function ReporteProduccionItem(props: {

  start: string;
  end: string;
  freq: string;
  periodo: string;
  usuario: string;
  enabled: boolean;
  rango: Rango;
  setRango: (r: Rango) => void;
  mesesSel: number[];
  setMesesSel: (m: number[]) => void;
}) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const { start, end, freq, periodo, usuario, enabled, rango, setRango, mesesSel, setMesesSel } = props;
  const [turno, setTurno] = useState("");
  const [maquina, setMaquina] = useState("");
  const [producto, setProducto] = useState("");
  const [estado, setEstado] = useState("");
  const [busy, setBusy] = useState<"xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Carga datos para poblar filtros (máquinas, productos, turnos) y exportar.
  // Determinar rango a partir de freq textual del periodo seleccionado arriba.
  const rangoCentro = useMemo<"dia" | "semana" | "mes" | "año" | "custom">(() => {
    const f = freq.toLowerCase();
    if (f.includes("diari")) return "dia";
    if (f.includes("seman")) return "semana";
    if (f.includes("mensu")) return "mes";
    if (f.includes("anual")) return "año";
    return "custom";
  }, [freq]);

  const dataQuery = useQuery({
    queryKey: ["reporte-produccion", start, end, rangoCentro, plantaActiva],
    queryFn: () => getProduccionCentro({ data: { rango: rangoCentro, start, end, planta: plantaActiva } }),
    enabled,
    staleTime: 30_000,
  });

  const data = dataQuery.data;
  const turnos = useMemo(() => Array.from(new Set((data?.tabla ?? []).map((r) => r.turno))).filter(Boolean), [data]);
  const maquinas = useMemo(() => Array.from(new Set((data?.tabla ?? []).map((r) => r.maquina).filter((v): v is string => !!v))), [data]);
  const productos = useMemo(() => Array.from(new Set((data?.tabla ?? []).map((r) => r.producto).filter((v): v is string => !!v))), [data]);

  const ctx = useMemo(
    () => ({
      tipoReporte: freq,
      periodoTexto: periodo,
      usuario,
      filtros: { turno: turno || undefined, maquina: maquina || undefined, producto: producto || undefined, estado: estado || undefined },
    }),
    [freq, periodo, usuario, turno, maquina, producto, estado],
  );

  const handle = async (kind: "xlsx") => {
    if (!data) return;
    setBusy(kind); setError(null);
    try {
      await exportProduccionXLSX(data, ctx);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">

      <div className={FILTER_PANEL_CLS}>
        <label className={FILTER_LABEL_CLS}>Agrupar reporte por</label>
        <RangoSelector
          rango={rango}
          setRango={setRango}
          mesesSel={mesesSel}
          setMesesSel={setMesesSel}
          includeTurno
        />
      </div>
          <div>
            <div className="text-sm font-bold text-foreground">Reporte de Producción</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Genera reporte detallado XLSX del periodo seleccionado, con filtros por turno, máquina, producto y estado de calidad.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Periodo: <span className="font-medium">{periodo}</span> · {freq}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
        <FilterSelect label="Turno" value={turno} onChange={setTurno} options={turnos} />
        <FilterSelect label="Máquina" value={maquina} onChange={setMaquina} options={maquinas} />
        <FilterSelect label="Producto" value={producto} onChange={setProducto} options={productos} />
        <div className="flex flex-col gap-1">
          <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Estado calidad</label>
          <select
            value={estado}
            onChange={(e) => setEstado(e.target.value)}
            className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
          >
            <option value="">Todos</option>
            <option value="liberado">Liberado</option>
            <option value="pendiente">Pendiente</option>
            <option value="rechazado">Rechazado</option>
          </select>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {dataQuery.isLoading
            ? "Cargando datos…"
            : dataQuery.isError
              ? "No se pudo cargar el reporte. Intenta nuevamente."
              : data
              ? `${data.tabla.length} registros disponibles · Última actualización: ${new Date(data.ultimaActualizacion).toLocaleString("es-MX", { timeZone: "America/Mexico_City", hour12: false })}`
              : "Sin datos disponibles"}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handle("xlsx")}
            disabled={!data || busy !== null || dataQuery.isError || dataQuery.isFetching}
            className={XLSX_BTN_CLS}
            title="Descargar XLSX detallado"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy === "xlsx" ? "Generando…" : "XLSX (BD)"}
          </button>
        </div>
      </div>
    </div>
  );
}

function FilterSelect(p: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{p.label}</label>
      <select
        value={p.value}
        onChange={(e) => p.onChange(e.target.value)}
        className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
      >
        <option value="">Todos</option>
        {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}



// ─────────────────────────────────────────────────────────────────
// Reporte Mensual / Anual — generador XLSX (filtros propios)
// ─────────────────────────────────────────────────────────────────
const MESES_RM = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function ReporteMensualItem({ usuario, enabled }: { usuario: string; enabled: boolean }) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number | "">("");
  const [busy, setBusy] = useState<"xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const modo: "anual" | "mensual" = month === "" ? "anual" : "mensual";
  const titulo = "Reporte Mensual";
  const periodoTexto = modo === "anual" ? `Año ${year}` : `${MESES_RM[(month as number) - 1]} ${year}`;

  const query = useQuery({
    queryKey: ["reporte-mensual", year, month, plantaActiva],
    queryFn: () => getReporteMensual({ data: { year, month: month === "" ? null : (month as number), planta: plantaActiva } }),
    enabled,
    staleTime: 30_000,
  });
  const data = query.data;

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = now.getFullYear() + 1; y >= 2020; y--) arr.push(y);
    return arr;
  }, [now]);

  const handle = async (kind: "xlsx") => {
    if (!data) return;
    setBusy(kind); setError(null);
    try {
      await exportReporteMensualXLSX(data, { usuario });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={FILTER_PANEL_CLS}>
            <label className={FILTER_LABEL_CLS}>Año / Mes</label>
            <div className="flex items-center gap-2">
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              >
                {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value === "" ? "" : Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              >
                <option value="">— Todos (Anual)</option>
                {MESES_RM.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">{titulo}</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Consolidado de producción y conformidad por {modo === "anual" ? "mes" : "día y máquina"}, con ranking de no conformes y trazabilidad por rollo.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Periodo: <span className="font-medium">{periodoTexto}</span> · Regla: último día del mes solo Primer Turno.
            </p>
          </div>
        </div>
      </div>


      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {query.isLoading
            ? "Cargando datos…"
            : query.isError
              ? "No se pudo cargar el reporte. Intenta nuevamente."
              : data
              ? `${data.resumen.rollosTotal.toLocaleString("es-MX")} rollos · ${data.trazabilidad.length} registros trazables`
              : "Sin datos disponibles"}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handle("xlsx")}
            disabled={!data || busy !== null || query.isError || query.isFetching}
            className={XLSX_BTN_CLS}
            title="Descargar XLSX detallado con trazabilidad"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy === "xlsx" ? "Generando…" : "XLSX (BD)"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Reporte de Turno — filtros: Fecha + Turno
// ─────────────────────────────────────────────────────────────────
const TURNO_LABEL_RT: Record<string, string> = {
  "1": "1er Turno",
  "2": "2do Turno",
  "3": "3er Turno",
};

function ReporteTurnoItem({ usuario, enabled }: { usuario: string; enabled: boolean }) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const todayISO = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);
  const [fecha, setFecha] = useState<string>(todayISO);
  const [turno, setTurno] = useState<string>("1");
  const [consultaKey, setConsultaKey] = useState<{ fecha: string; turno: string } | null>(null);
  const [busy, setBusy] = useState<"xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);
  

  // Día operativo: 07:00 (México) del día elegido → 07:00 del día siguiente (incluye T3 completo).
  const startISO = consultaKey ? new Date(`${consultaKey.fecha}T07:00:00-06:00`).toISOString() : "";
  const endISO = consultaKey
    ? new Date(new Date(`${consultaKey.fecha}T07:00:00-06:00`).getTime() + 24 * 3600_000).toISOString()
    : "";

  const dataQuery = useQuery({
    queryKey: ["reporte-turno", consultaKey?.fecha, consultaKey?.turno, plantaActiva],
    queryFn: () => getProduccionCentro({ data: { rango: "dia" as const, start: startISO, end: endISO, planta: plantaActiva } }),
    enabled: enabled && !!consultaKey,
    staleTime: 0,
  });

  const filtered = useMemo(() => {
    if (!dataQuery.data || !consultaKey) return null;
    return filterCentroByTurnoFecha(dataQuery.data, consultaKey.fecha, consultaKey.turno);
  }, [dataQuery.data, consultaKey]);


  const ctx = consultaKey ? { fecha: consultaKey.fecha, turno: consultaKey.turno, usuario } : null;

  const handle = async (kind: "xlsx") => {
    if (!filtered || !ctx) return;
    setBusy(kind); setError(null);
    try {
      await exportReporteTurnoXLSX(filtered, ctx);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={FILTER_PANEL_CLS}>
            <label className={FILTER_LABEL_CLS}>Fecha y turno</label>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              />
              <select
                value={turno}
                onChange={(e) => setTurno(e.target.value)}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              >
                <option value="1">1er Turno</option>
                <option value="2">2do Turno</option>
                <option value="3">3er Turno</option>
              </select>
              <button
                onClick={() => setConsultaKey({ fecha, turno })}
                disabled={!enabled || !fecha}
                className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/20 disabled:opacity-50"
              >
                Consultar
              </button>
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Reporte de Turno</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Desempeño operativo consolidado por fecha y turno. Todos los indicadores provienen directamente de la base de datos productiva.
            </p>
            {consultaKey && (
              <p className="mt-1 text-[11px] text-muted-foreground">
                Consultando: <span className="font-medium">{consultaKey.fecha}</span> · {TURNO_LABEL_RT[consultaKey.turno]}
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {!consultaKey
            ? "Selecciona fecha y turno, luego pulsa Consultar."
            : dataQuery.isLoading
              ? "Cargando datos…"
              : dataQuery.error
                ? <span className="text-destructive">{(dataQuery.error as Error).message}</span>
                : filtered
                  ? `${filtered.rows.length} registros · Última actualización: ${new Date(filtered.ultimaActualizacion).toLocaleString("es-MX", { timeZone: "America/Mexico_City", hour12: false })}`
                  : "Sin datos disponibles"}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handle("xlsx")}
            disabled={!filtered || busy !== null || dataQuery.isError || dataQuery.isFetching}
            className={XLSX_BTN_CLS}
            title="Exportar Excel"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy === "xlsx" ? "Generando…" : "XLSX"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Reporte General — XLSX con filtros propios (Turno/Día/Semana/Mes/Año)
// ─────────────────────────────────────────────────────────────────
function ReporteGeneralItem({ enabled }: { enabled: boolean }) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const [rango, setRango] = useState<Rango>("semana");
  const [mesesSel, setMesesSel] = useState<number[]>(MESES.map((_, i) => i));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const labFilter = useLabFilter();
  const periodo = rangoLabel(rango, mesesSel);
  const freq = rangoToFreq(rango);
  const { start, end } = useMemo(() => computeWindow(rango, mesesSel), [rango, mesesSel]);

  const handle = async () => {
    if (!enabled) return;
    setBusy(true); setError(null);
    try {
      const fresh = await getReportes({ data: { start, end, planta: plantaActiva } });
      const hojas = fresh.datasets?.["Reporte General"] ?? [{ sheet: "Datos", rows: [] }];
      const out = hojas.map((h) => ({
        ...h,
        rows: h.rows.filter((row) => {
          const maq = typeof row.maquina === "string" ? row.maquina : null;
          if (!maq) return true;
          return labFilter.isMachineAllowed(maq);
        }).map((row) => {
          const { tipo_codigo: _, ...rest } = row;
          return rest;
        }),
      }));
      await descargarXLSX("Reporte General", out);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={FILTER_PANEL_CLS}>
            <label className={FILTER_LABEL_CLS}>Agrupar reporte por</label>
            <RangoSelector
              rango={rango}
              setRango={setRango}
              mesesSel={mesesSel}
              setMesesSel={setMesesSel}
              includeTurno
            />
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Reporte General</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Todos los rollos producidos del periodo con sus 14 variables (solo XLSX).
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Periodo: <span className="font-medium">{periodo}</span> · {freq}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {busy ? "Generando…" : "Listo para descargar"}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handle}
            disabled={!enabled || busy}
            className={XLSX_BTN_CLS}
            title="Descargar XLSX con todos los rollos del periodo (datos en tiempo real)"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy ? "Generando…" : "XLSX (BD)"}
          </button>
        </div>
      </div>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────────
// Reporte CONSOLIDADO — por fecha (todas las máquinas MP-04..MP-07)
// ─────────────────────────────────────────────────────────────────
function ReporteConsolidadoItem({ enabled }: { enabled: boolean }) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const todayISO = useMemo(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);
  const [fecha, setFecha] = useState<string>(todayISO);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handle = async () => {
    if (!enabled) return;
    setBusy(true);
    setError(null);
    try {
      const data = await getConsolidado({ data: { fecha, planta: plantaActiva } });
      await exportConsolidadoXLSX(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const totalRollos = "—";

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={FILTER_PANEL_CLS}>
            <label className={FILTER_LABEL_CLS}>Fecha del reporte</label>
            <div className="flex flex-wrap items-center gap-2">
              <CalendarRange className="h-4 w-4 text-blue-600" />
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              />
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Reporte Consolidado</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Consolidado diario por máquina (MP-07, MP-06, MP-05, MP-04) con encabezado
              documental EPST-004. Filtra por <code>hora_muestreo</code> en zona horaria de México.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Bloques por máquina y turno, resumen por turno, total por máquina y total general del día.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {busy ? "Generando…" : `Listo · ${totalRollos}`}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handle}
            disabled={!enabled || busy || !fecha}
            className={XLSX_BTN_CLS}
            title="Exportar a Excel con logotipo y diseño documental"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy ? "Generando…" : "Exportar a Excel"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Reporte de Producción Mensual (dinámico) — formato FOR-PRO-05
// ─────────────────────────────────────────────────────────────────
function ReporteProduccionMesItem({ enabled }: { enabled: boolean }) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["reporte-produccion-mes", year, month, plantaActiva],
    queryFn: () => getReporteProduccionMes({ data: { year, month, planta: plantaActiva } }),
    enabled,
    staleTime: 30_000,
  });
  const data = query.data;

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = now.getFullYear() + 1; y >= 2020; y--) arr.push(y);
    return arr;
  }, [now]);

  const handle = async () => {
    if (!data) return;
    setBusy(true); setError(null);
    try {
      await exportReporteProduccionMesXLSX(data);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const diasCount = data?.dias.length ?? 0;
  const periodo = `${MESES_RM[month - 1]} ${year}`;

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={FILTER_PANEL_CLS}>
            <label className={FILTER_LABEL_CLS}>Mes / Año</label>
            <div className="flex items-center gap-2">
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              >
                {MESES_RM.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <select
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs"
              >
                {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">Producción por Mes (dinámico)</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Formato FOR-PRO-05. Columnas por día generadas automáticamente: inicia el día 1 desde el Turno 2 y avanza hasta el último turno cerrado al momento de generar el reporte.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Periodo: <span className="font-medium">{periodo}</span> · {diasCount} días incluidos
              {data?.ultimoTurnoCerrado && <> · Último cierre: <span className="font-medium">{data.ultimoTurnoCerrado}</span></>}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {query.isLoading
            ? "Cargando datos…"
            : query.isError
              ? "No se pudo cargar el reporte. Intenta nuevamente."
              : data
              ? `${data.maquinas.length} máquinas con producción · ${data.totalGeneral.toLocaleString("es-MX", { minimumFractionDigits: 2 })} kg totales`
              : "Sin datos disponibles"}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handle}
            disabled={!data || busy || query.isError || query.isFetching}
            className={XLSX_BTN_CLS}
            title="Descargar reporte mensual de producción en Excel"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy ? "Generando…" : "XLSX"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────
// Reporte NO CONFORME — rollos NC y CONDICIONADO del mes vigente
// ─────────────────────────────────────────────────────────────────
function ReporteNoConformeItem({ enabled }: { enabled: boolean }) {
  const plantaActiva = usePlantaEfectivaCodigo();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [busy, setBusy] = useState<"pdf" | "xlsx" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["reporte-no-conforme", year, month, plantaActiva],
    queryFn: () => getReporteNoConforme({ data: { year, month, planta: plantaActiva } }),
    enabled,
    staleTime: 30_000,
  });
  const data = query.data;
  const rows: NoConformeRow[] = data?.rows ?? [];

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = now.getFullYear() + 1; y >= 2020; y--) arr.push(y);
    return arr;
  }, [now]);

  const handle = async (kind: "xlsx") => {
    if (!data) return;
    setBusy(kind); setError(null);
    try {
      if (kind === "xlsx") await exportReporteNoConformeXLSX(data, rows);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const periodo = `${MESES_RM[month - 1]} ${year}`;
  const totalNC = rows.filter((r) => r.estatus === "NO CONFORME").length;
  const totalCond = rows.filter((r) => r.estatus === "CONDICIONADO").length;

  return (
    <div className={CARD_CLS}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className={FILTER_PANEL_CLS}>
            <label className={FILTER_LABEL_CLS}>Mes / Año</label>
            <div className="flex items-center gap-2">
              <select value={month} onChange={(e) => setMonth(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs">
                {MESES_RM.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <select value={year} onChange={(e) => setYear(Number(e.target.value))}
                className="rounded-md border border-input bg-background px-2 py-1.5 text-xs">
                {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-foreground">NO CONFORME</div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Seguimiento diario a rollos retenidos (NC) y condicionados (liberados con justificación).
              Día 1 desde el Turno 2 · solo turnos cerrados. Datos directos de la base productiva.
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Periodo: <span className="font-medium">{periodo}</span>
              {data?.ultimoTurnoCerrado && <> · Último cierre: <span className="font-medium">{data.ultimoTurnoCerrado}</span></>}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <div className="text-[11px] text-muted-foreground">
          {query.isLoading
            ? "Cargando datos…"
            : query.error
              ? <span className="text-destructive">{(query.error as Error).message}</span>
              : data
                ? `${rows.length} registros · ${totalNC} NC · ${totalCond} condicionados`
                : "Sin datos disponibles"}
          {error && <span className="ml-2 text-destructive">· {error}</span>}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => handle("xlsx")} disabled={!data || busy !== null || query.isError || query.isFetching} className={XLSX_BTN_CLS}
            title="Descargar Excel del seguimiento de rollos no conformes">
            <FileSpreadsheet className="h-3.5 w-3.5" /> {busy === "xlsx" ? "Generando…" : "XLSX"}
          </button>
        </div>
      </div>
    </div>
  );
}

