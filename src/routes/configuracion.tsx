import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { queryOptions, useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppLayout } from "@/components/layout/AppLayout";
import { SessionGate } from "@/components/SessionGate";
import { Save, Eye, X, Mail, Sliders, Bell, ShieldAlert, FileCheck2, Lock, Monitor, Cloud, Plus, Clock3, Copy } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import logoConvertipap from "@/assets/logo-convertipap.png";
import { toast } from "sonner";
import { getAppSettings, updateAppSettings, type AppSettings } from "@/lib/settings.functions";
import { getBackendInfo, type BackendInfo } from "@/lib/backend-info.functions";
import { getCEOReport } from "@/lib/ceo-report.functions";
import { listEnviosCierreTurno, type ReporteTurnoEnvio } from "@/lib/reporte-turno-envios.functions";
import { useAuth } from "@/lib/auth";
import { VISION_CAROUSELS } from "@/lib/operator-vision-carousel";
import { enlaceVisor } from "@/lib/visor-enlace";
import { useClavesVisores } from "@/hooks/use-enlaces-visor";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/configuracion")({
  component: ConfigGate,
  ssr: false,
  head: () => ({
    meta: [
      { title: "Configuración del sistema | Convertipap" },
      { name: "description", content: "Administración de parámetros, accesos, monitores y reportes de Convertipap." },
      { property: "og:title", content: "Configuración del sistema | Convertipap" },
      { property: "og:description", content: "Administración de parámetros, accesos, monitores y reportes de Convertipap." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  errorComponent: ({ error }) => (
    <AppLayout title="Configuración del sistema">
      <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
        No se pudo cargar la configuración: {(error as Error).message}
      </div>
    </AppLayout>
  ),
});

function ConfigGate() {
  return (
    <SessionGate>
      <ConfigPage />
    </SessionGate>
  );
}

const settingsQueryOptions = queryOptions({
  queryKey: ["app_settings"],
  queryFn: () => getAppSettings(),
});

function ConfigPage() {
  const { session } = useAuth();
  const settingsQuery = useQuery({
    ...settingsQueryOptions,
    enabled: !!session?.access_token,
    retry: false,
  });

  if (settingsQuery.error) {
    return (
      <AppLayout title="Configuración del sistema">
        <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          No se pudo cargar la configuración: {settingsQuery.error.message}
        </div>
      </AppLayout>
    );
  }

  if (settingsQuery.isLoading || !settingsQuery.data) {
    return (
      <AppLayout title="Configuración del sistema">
        <div className="rounded-md border border-border bg-card p-4 text-sm text-muted-foreground">Cargando configuración…</div>
      </AppLayout>
    );
  }

  return <ConfigContent settings={settingsQuery.data} />;
}

function ConfigContent({ settings }: { settings: AppSettings }) {
  const { hasRole, user } = useAuth();
  const isAdmin = hasRole("administrador");
  const isAdgral = (user?.email ?? "").toLowerCase() === "adgral@convertipap.site";
  const [previewCEO, setPreviewCEO] = useState(false);
  const [confirmEvidencia, setConfirmEvidencia] = useState(false);
  const [form, setForm] = useState<AppSettings>(settings);
  const qc = useQueryClient();
  const updateFn = useServerFn(updateAppSettings);

  useEffect(() => { setForm(settings); }, [settings]);

  const mutation = useMutation({
    mutationFn: (data: Omit<AppSettings, "id" | "updated_at">) => updateFn({ data }),
    onSuccess: (saved) => {
      qc.setQueryData(["app_settings"], saved);
      toast.success("Configuración guardada");
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = <K extends keyof AppSettings>(k: K, v: AppSettings[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const handleSave = () => {
    const { id: _id, updated_at: _u, ...payload } = form;
    void _id; void _u;
    mutation.mutate(payload);
  };

  return (
    <AppLayout title="Configuración del sistema">
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <Card icon={Sliders} title="Parámetros generales" desc="Aplican a todas las máquinas">
            {false && (
            <Field
              label="Tolerancia de advertencia (% del rango)"
              value={String(form.tolerancia_advertencia_pct)}
              suffix="%"
              onChange={(v) => set("tolerancia_advertencia_pct", Number(v) || 0)}
              type="number"
            />
            )}
            <ShiftRange
              label="Turno 1"
              inicio={form.turno1_inicio}
              fin={form.turno1_fin}
              onInicio={(v) => set("turno1_inicio", v)}
              onFin={(v) => set("turno1_fin", v)}
            />
            <ShiftRange
              label="Turno 2"
              inicio={form.turno2_inicio}
              fin={form.turno2_fin}
              onInicio={(v) => set("turno2_inicio", v)}
              onFin={(v) => set("turno2_fin", v)}
            />
            <ShiftRange
              label="Turno 3"
              inicio={form.turno3_inicio}
              fin={form.turno3_fin}
              onInicio={(v) => set("turno3_inicio", v)}
              onFin={(v) => set("turno3_fin", v)}
            />
            <Field
              label="Frecuencia de muestreo sugerida"
              value={String(form.frecuencia_muestreo_min)}
              suffix="min"
              onChange={(v) => set("frecuencia_muestreo_min", Number(v) || 0)}
              type="number"
            />
            {false && (
            <Field
              label="Costo de no calidad"
              value={String(form.costo_no_calidad_kg ?? 18)}
              suffix="MXN/kg"
              onChange={(v) => set("costo_no_calidad_kg", Number(v) || 0)}
              type="number"
            />
            )}
          </Card>

          {isAdmin && <MachineAccessCodesCard />}
        </div>

        <div className="space-y-4">
          {false && (
          <Card icon={Bell} title="Notificaciones" desc="Alertas automáticas del sistema">
            <Toggle
              label="Alerta por valor fuera de rango"
              on={form.notif_fuera_rango}
              onChange={(v) => set("notif_fuera_rango", v)}
              hint="Envía una notificación cuando una variable supere los límites configurados."
            />
            <Toggle
              label="Resumen diario por correo"
              on={form.notif_resumen_diario}
              onChange={(v) => set("notif_resumen_diario", v)}
              hint="Envía automáticamente un resumen diario de producción."
            />
            <Toggle
              label="Notificar no conformidades a supervisor"
              on={form.notif_no_conformidades}
              onChange={(v) => set("notif_no_conformidades", v)}
              hint="Notifica incidencias y eventos de calidad al supervisor responsable."
            />
            <Toggle
              label="Resumen semanal a dirección"
              on={form.notif_resumen_semanal}
              onChange={(v) => set("notif_resumen_semanal", v)}
              hint="Genera un reporte consolidado semanal para dirección."
            />
            <div className="mt-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
              <Toggle
                label="Reporte CEO"
                on={form.ceo_report_enabled}
                onChange={(v) => set("ceo_report_enabled", v)}
                hint="Correo ejecutivo diario con producción total, estado de las máquinas, eficiencia general, tiempo de paro, calidad, alertas críticas y resumen ejecutivo automático."
              />
              <div className="mt-3 space-y-3">
                <div className="grid grid-cols-[140px_1fr] items-center gap-3">
                  <label className="text-xs text-muted-foreground">Hora de envío</label>
                  <Hora24Input value={form.ceo_report_hora} onChange={(v) => set("ceo_report_hora", v)} />
                </div>
                <div className="grid grid-cols-[140px_1fr] items-start gap-3">
                  <label className="pt-1.5 text-xs text-muted-foreground">Destinatarios</label>
                  <div>
                    <input
                      type="text"
                      value={form.ceo_report_destinatarios}
                      onChange={(e) => set("ceo_report_destinatarios", e.target.value)}
                      placeholder="correo1@empresa.com, correo2@empresa.com"
                      className="w-full rounded-md border border-input bg-background px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Separa varios correos con coma. El reporte se enviará a todos los destinatarios listados.
                    </p>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="text-[11px] text-muted-foreground">
                  El reporte se envía automáticamente a los correos configurados.
                </p>
                <button
                  onClick={() => setPreviewCEO(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-primary/40 bg-background px-2.5 py-1.5 text-[11px] font-semibold text-primary hover:bg-primary/10"
                >
                  <Eye className="h-3.5 w-3.5" /> Previsualizar reporte
                </button>
              </div>
            </div>
          </Card>
          )}
          {previewCEO && <CEOReportPreview onClose={() => setPreviewCEO(false)} />}

          {false && isAdmin && (
            <Card icon={FileCheck2} title="Control documental de especificaciones" desc="Variables de Calidad · Catálogo Maestro">
              <Toggle
                label="Exigir evidencia documental vigente"
                on={form.spec_evidencia_obligatoria}
                onChange={(v) => {
                  if (v && !form.spec_evidencia_obligatoria) {
                    setConfirmEvidencia(true);
                  } else {
                    set("spec_evidencia_obligatoria", false);
                  }
                }}
                hint="Cuando está activa, no se puede editar, agregar ni inactivar variables si la especificación no tiene evidencia documental vigente."
              />
              <div className="mt-2 flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                Estado actual:{" "}
                <span className={`font-semibold ${form.spec_evidencia_obligatoria ? "text-emerald-700" : "text-muted-foreground"}`}>
                  {form.spec_evidencia_obligatoria ? "Activa" : "Inactiva"}
                </span>
                <span className="opacity-60">· Recuerda guardar los cambios.</span>
              </div>
            </Card>
          )}

          {confirmEvidencia && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setConfirmEvidencia(false)}>
              <div className="w-full max-w-md rounded-xl bg-card p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
                <div className="mb-3 flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                    <ShieldAlert className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Activar evidencia obligatoria</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      Al activar esta opción, no se permitirá editar, agregar o inactivar variables sin evidencia documental vigente.
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                  <button
                    onClick={() => setConfirmEvidencia(false)}
                    className="rounded-md border border-input bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-accent"
                  >
                    Cancelar
                  </button>
                  <button
                    onClick={() => { set("spec_evidencia_obligatoria", true); setConfirmEvidencia(false); }}
                    className="rounded-md bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
                  >
                    Activar
                  </button>
                </div>
              </div>
            </div>
          )}


          <BackendInfoCard />

          {isAdmin && <MonitorUrlsCard />}
          {isAdmin && <CarouselUrlsCard />}

          {isAdmin && <DestinatariosTurnoCard />}

          {isAdgral && <HistorialEnviosTurnoCard />}
        </div>

        <button
          onClick={handleSave}
          disabled={mutation.isPending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm hover:opacity-90 disabled:opacity-50 lg:col-span-2"
        >
          <Save className="h-4 w-4" /> {mutation.isPending ? "Guardando…" : "Guardar cambios"}
        </button>
      </div>
    </AppLayout>
  );
}

function Card({ icon: Icon, title, desc, children }: { icon?: React.ComponentType<{ className?: string }>; title: string; desc?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
      <div className="mb-3 flex items-start gap-3">
        {Icon && (
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" />
          </div>
        )}
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          {desc && <p className="text-xs text-muted-foreground">{desc}</p>}
        </div>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Field({ label, value, suffix, onChange, type = "text" }: { label: string; value: string; suffix?: string; onChange: (v: string) => void; type?: string }) {
  return (
    <div className="grid grid-cols-2 items-center gap-3">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="relative">
        <input
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-md border border-input bg-background py-1.5 pl-3 pr-16 text-sm focus:outline-none focus:ring-2 focus:ring-ring [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{suffix}</span>}
      </div>
    </div>
  );
}

function ShiftRange({ label, inicio, fin, onInicio, onFin }: { label: string; inicio: string; fin: string; onInicio: (v: string) => void; onFin: (v: string) => void }) {
  return (
    <div className="grid grid-cols-[1fr_1fr_1fr] items-center gap-3">
      <label className="text-xs text-muted-foreground">{label}</label>
      <div className="relative">
        <Hora24Input value={inicio} onChange={(v) => onInicio(v)} />
        <span className="pointer-events-none absolute -top-2 left-2 bg-card px-1 text-[9px] uppercase tracking-wider text-muted-foreground">Inicio</span>
      </div>
      <div className="relative">
        <Hora24Input value={fin} onChange={(v) => onFin(v)} />
        <span className="pointer-events-none absolute -top-2 left-2 bg-card px-1 text-[9px] uppercase tracking-wider text-muted-foreground">Término</span>
      </div>
    </div>
  );
}

function Toggle({ label, on, hint, onChange }: { label: string; on?: boolean; hint?: string; onChange?: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange?.(!on)}
      className="flex w-full items-start justify-between gap-3 text-left"
    >
      <div className="flex-1">
        <span className="text-sm text-foreground">{label}</span>
        {hint && <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{hint}</p>}
      </div>
      <span className={`relative mt-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${on ? "bg-primary" : "bg-muted"}`}>
        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : "translate-x-0.5"}`} />
      </span>
    </button>
  );
}

function CEOReportPreview({ onClose }: { onClose: () => void }) {
  const { session } = useAuth();
  const reportQuery = useQuery({
    queryKey: ["ceo-report"],
    queryFn: () => getCEOReport(),
    enabled: !!session?.access_token,
    retry: false,
  });

  const now = new Date();
  const fecha = now.toLocaleDateString("es-MX", { timeZone: "America/Mexico_City", 
    weekday: "long", year: "numeric", month: "long", day: "numeric", hour12: false });
  const hora = now.toLocaleTimeString("es-MX", { timeZone: "America/Mexico_City", hour: "2-digit", minute: "2-digit", hour12: false });

  if (reportQuery.error) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
        <div className="w-full max-w-md rounded-xl bg-card p-5 text-sm text-destructive shadow-2xl" onClick={(e) => e.stopPropagation()}>
          No se pudo cargar la previsualización: {reportQuery.error.message}
        </div>
      </div>
    );
  }

  const data = reportQuery.data;
  const estadoLabel = (e: string) =>
    e === "operando" ? "Operando" : e === "paro" ? "En paro" : e === "mantenimiento" ? "Mantenimiento" : "Libre";
  const estadoCls = (e: string) =>
    e === "operando" ? "bg-emerald-100 text-emerald-700"
      : e === "paro" ? "bg-red-100 text-red-700"
      : e === "mantenimiento" ? "bg-amber-100 text-amber-700"
      : "bg-gray-100 text-gray-600";
  const estatusCls = (s: string) =>
    s === "Liberado" ? "bg-emerald-100 text-emerald-700"
      : s === "Rechazado" ? "bg-red-100 text-red-700"
      : s === "Retenido" ? "bg-amber-100 text-amber-700"
      : "bg-gray-100 text-gray-600";
  const fmtFecha = (iso: string) =>
    new Date(iso).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-border bg-muted/30 px-5 py-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Mail className="h-4 w-4 text-primary" /> Previsualización · Reporte CEO
          </div>
          <button onClick={onClose} className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[calc(92vh-52px)] overflow-y-auto bg-[#f5f6f8] p-6">
          <div className="mx-auto max-w-3xl rounded-lg bg-white shadow-sm">
            <div className="rounded-t-lg bg-gradient-to-r from-primary to-primary/80 px-6 py-5 text-primary-foreground">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md p-1.5 shadow-sm">
                    <img src={logoConvertipap} alt="Convertipap" className="h-full w-full object-contain" />
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider opacity-90">Convertipap · Reporte Ejecutivo Diario</div>
                    <div className="mt-0.5 text-xl font-bold leading-tight">Resumen de producción · Últimas 24h</div>
                  </div>
                </div>
                <div className="text-right text-[11px] leading-relaxed opacity-95">
                  <div className="capitalize">{fecha}</div>
                  <div>Generado a las {hora}</div>
                </div>
              </div>
            </div>

            {!data ? (
              <div className="p-6 text-sm text-gray-500">Cargando datos…</div>
            ) : (
              <>
                {/* KPIs producción */}
                <div className="grid grid-cols-2 gap-3 border-b border-gray-200 p-5 sm:grid-cols-4">
                  <KPI label="Rollos producidos" value={String(data.totales.rollos)} />
                  <KPI label="Kg producidos" value={data.totales.kg.toLocaleString("es-MX")} />
                  <KPI label="OEE promedio" value={`${data.totales.oeePromedio}%`} />
                  <KPI label="Máquinas activas" value={`${data.totales.maquinasActivas}/${data.totales.maquinasTotales}`} />
                </div>

                {/* KPIs calidad */}
                <div className="grid grid-cols-2 gap-3 border-b border-gray-200 px-5 pb-5 sm:grid-cols-4">
                  <KPI label="Cumplimiento" value={`${data.calidad.cumplimientoPct}%`} />
                  <KPI label="Muestras" value={String(data.calidad.muestrasTotales)} />
                  <KPI label="Rollos no liberados" value={String(data.calidad.rollosNoLiberados)} />
                  <KPI label="Kg no liberados" value={data.calidad.kgNoLiberados.toLocaleString("es-MX")} />
                </div>

                {/* Desglose por máquina */}
                <div className="border-b border-gray-200 p-5">
                  <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-gray-500">Desglose por máquina</div>
                  {data.maquinas.length === 0 ? (
                    <p className="text-xs text-gray-500">Sin máquinas registradas.</p>
                  ) : (
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-gray-200 text-left text-[10px] uppercase tracking-wider text-gray-500">
                          <th className="py-2">Máquina</th>
                          <th className="py-2">Estado</th>
                          <th className="py-2 text-right">Rollos</th>
                          <th className="py-2 text-right">Kg</th>
                          <th className="py-2 text-right">OEE</th>
                          <th className="py-2 text-right">Paro (min)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.maquinas.map((m) => (
                          <tr key={m.codigo} className="border-b border-gray-100 last:border-0">
                            <td className="py-2 font-semibold text-gray-900">{m.codigo}</td>
                            <td className="py-2">
                              <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${estadoCls(m.estado)}`}>
                                {estadoLabel(m.estado)}
                              </span>
                            </td>
                            <td className="py-2 text-right tabular-nums text-gray-700">{m.rollos}</td>
                            <td className="py-2 text-right tabular-nums text-gray-700">{m.kg.toLocaleString("es-MX")}</td>
                            <td className="py-2 text-right tabular-nums text-gray-700">{m.oee}%</td>
                            <td className="py-2 text-right tabular-nums text-gray-700">{m.paroMin}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Listado de rollos */}
                <div className="border-b border-gray-200 p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Listado de rollos · {data.rollos.length}
                    </div>
                  </div>
                  {data.rollos.length === 0 ? (
                    <p className="text-xs text-gray-500">Sin rollos capturados en las últimas 24h.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr className="border-b border-gray-200 text-left text-[10px] uppercase tracking-wider text-gray-500">
                            <th className="py-2 pr-2">Folio</th>
                            <th className="py-2 pr-2">Fecha</th>
                            <th className="py-2 pr-2">Máq.</th>
                            <th className="py-2 pr-2">Turno</th>
                            <th className="py-2 pr-2">Cód. Producto</th>
                            <th className="py-2 pr-2 text-right">Peso (kg)</th>
                            <th className="py-2 pr-2 text-right">Ancho útil</th>
                            <th className="py-2 pr-2 text-right">Blancura R457 (%)</th>
                            <th className="py-2 pr-2 text-right">Diámetro (cm)</th>
                            <th className="py-2 pr-2">Estatus</th>
                            <th className="py-2">Defectos</th>
                          </tr>
                        </thead>
                        <tbody>
                          {data.rollos.map((r, i) => (
                            <tr key={`${r.folio}-${i}`} className="border-b border-gray-100 last:border-0 align-top">
                              <td className="py-2 pr-2 font-semibold text-gray-900">{r.folio}</td>
                              <td className="py-2 pr-2 text-gray-700">{fmtFecha(r.fecha)}</td>
                              <td className="py-2 pr-2 text-gray-700">{r.maquina}</td>
                              <td className="py-2 pr-2 text-gray-700">{r.turno}</td>
                              <td className="py-2 pr-2 text-gray-700">{r.codigoProducto}</td>
                              <td className="py-2 pr-2 text-right tabular-nums text-gray-700">
                                {r.pesoKg != null ? r.pesoKg.toLocaleString("es-MX") : "—"}
                              </td>
                              <td className="py-2 pr-2 text-right tabular-nums text-gray-700">
                                {r.anchoUtil != null ? r.anchoUtil.toLocaleString("es-MX") : "—"}
                              </td>
                              <td className="py-2 pr-2 text-right tabular-nums text-gray-700">
                                {r.blancuraR457 != null ? r.blancuraR457.toLocaleString("es-MX") : "—"}
                              </td>
                              <td className="py-2 pr-2 text-right tabular-nums text-gray-700">
                                {r.diametro != null ? r.diametro.toLocaleString("es-MX") : "—"}
                              </td>
                              <td className="py-2 pr-2">
                                <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${estatusCls(r.estatus)}`}>
                                  {r.estatus}
                                </span>
                              </td>
                              <td className="py-2 text-gray-700">
                                {r.defectos.length ? r.defectos.join(", ") : "—"}
                              </td>
                            </tr>
                          ))}

                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="p-5">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-500">Resumen ejecutivo</div>
                  <p className="text-xs leading-relaxed text-gray-700">
                    En las últimas 24 horas se produjeron <b>{data.totales.rollos}</b> rollos
                    (<b>{data.totales.kg.toLocaleString("es-MX")} kg</b>) con un OEE promedio del{" "}
                    <b>{data.totales.oeePromedio}%</b> y cumplimiento de calidad del{" "}
                    <b>{data.calidad.cumplimientoPct}%</b>. {data.calidad.rollosNoLiberados > 0 ? (
                      <>Se detectaron <b>{data.calidad.rollosNoLiberados}</b> rollos no liberados ({data.calidad.kgNoLiberados.toLocaleString("es-MX")} kg).</>
                    ) : (
                      <>No se reportan rollos retenidos o rechazados.</>
                    )}
                  </p>
                </div>
              </>
            )}

            <div className="rounded-b-lg border-t border-gray-200 bg-gray-50 px-5 py-3 text-center text-[10px] text-gray-500">
              Generado automáticamente por la plataforma Convertipap · Calidad &amp; Producción · Envío diario 07:00 am
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KPI({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-gray-200 bg-gray-50 p-3">
      <div className="text-[10px] font-medium uppercase tracking-wider text-gray-500">{label}</div>
      <div className="mt-1 text-lg font-bold tabular-nums text-gray-900">{value}</div>
    </div>
  );
}

function BackendInfoCard() {
  const { session } = useAuth();
  const { data, isLoading, error } = useQuery({
    queryKey: ["backend-info"],
    queryFn: () => getBackendInfo(),
    enabled: !!session?.access_token,
    retry: false,
    refetchInterval: 30000,
  });

  const envBadge = (env: BackendInfo["environment"]) => {
    const classes: Record<BackendInfo["environment"], string> = {
      local: "bg-slate-100 text-slate-700",
      desarrollo: "bg-blue-100 text-blue-700",
      staging: "bg-amber-100 text-amber-700",
      producción: "bg-emerald-100 text-emerald-700",
      desconocido: "bg-gray-100 text-gray-600",
    };
    return classes[env];
  };

  return (
    <Card icon={Cloud} title="Infraestructura y entorno" desc="Base de datos y entorno de despliegue">
      {isLoading && <div className="text-xs text-muted-foreground">Cargando información…</div>}
      {error && (
        <div className="text-xs text-destructive">No se pudo obtener la información: {(error as Error).message}</div>
      )}
      {data && (
        <div className="grid grid-cols-2 gap-x-5 gap-y-2">
          <div className="grid grid-cols-2 items-center gap-2">
            <span className="text-xs text-muted-foreground">Proveedor</span>
            <span className="text-sm font-medium text-foreground">{data.provider}</span>
          </div>
          <div className="grid grid-cols-2 items-center gap-2">
            <span className="text-xs text-muted-foreground">Servicio</span>
            <span className="text-sm font-medium text-foreground">{data.service}</span>
          </div>
          <div className="grid grid-cols-2 items-center gap-2">
            <span className="text-xs text-muted-foreground">Región</span>
            <span className="text-sm font-medium text-foreground">{data.region}</span>
          </div>
          <div className="grid grid-cols-2 items-center gap-2">
            <span className="text-xs text-muted-foreground">Entorno</span>
            <span className={`inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-semibold ${envBadge(data.environment)}`}>
              {data.environmentLabel}
            </span>
          </div>
          <div className="grid grid-cols-2 items-center gap-2">
            <span className="text-xs text-muted-foreground">Host</span>
            <span className="text-sm font-medium text-foreground">{data.host}</span>
          </div>
          <div className="grid grid-cols-2 items-center gap-2">
            <span className="text-xs text-muted-foreground">Estado de la base de datos</span>
            <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${data.status === "conectado" ? "text-emerald-700" : "text-destructive"}`}>
              <span className={`h-2 w-2 rounded-full ${data.status === "conectado" ? "bg-emerald-500" : "bg-destructive"}`} />
              {data.status === "conectado" ? "Conectado" : "Desconectado"}
            </span>
          </div>
          <div className="col-span-2 text-[10px] text-muted-foreground">
            Última verificación: {new Date(data.lastCheck).toLocaleString("es-MX", { timeZone: "America/Mexico_City", hour12: false })}
          </div>
        </div>
      )}
    </Card>
  );
}

type MaquinaRow = { id: string; codigo: string; nombre: string; access_code: string | null };

/** Máquinas con visor Operator Vision (debe coincidir con MAQUINAS_VALIDAS del visor). */
const MAQUINAS_CON_VISOR = ["MP-01", "MP-04", "MP-05", "MP-06", "MP-07"] as const;

function MachineAccessCodesCard() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [reveal, setReveal] = useState<Record<string, boolean>>({});

  const { data, isLoading, error } = useQuery({
    queryKey: ["maquinas-access-codes"],
    queryFn: async () => {
      const [{ data: maqs, error: mErr }, { data: codes, error: cErr }] = await Promise.all([
        supabase.from("maquinas").select("id, codigo, nombre").eq("activo", true).order("codigo"),
        supabase.from("maquina_access_codes").select("maquina_id, access_code"),
      ]);
      if (mErr) throw mErr;
      if (cErr) throw cErr;
      const byMaq = new Map((codes ?? []).map((c) => [c.maquina_id, c.access_code]));
      return (maqs ?? []).map((m) => ({ ...m, access_code: byMaq.get(m.id) ?? null })) as MaquinaRow[];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({ id, code }: { id: string; code: string }) => {
      const { error } = await supabase
        .from("maquina_access_codes")
        .upsert({ maquina_id: id, access_code: code }, { onConflict: "maquina_id" });
      if (error) throw error;
    },
    onSuccess: (_d, vars) => {
      toast.success(`Código actualizado`);
      setEdits((e) => {
        const { [vars.id]: _omit, ...rest } = e;
        return rest;
      });
      qc.invalidateQueries({ queryKey: ["maquinas-access-codes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card
      icon={Monitor}
      title="Códigos de acceso · Pantallas Operativas"
      desc="La pantalla pide este PIN cada vez que se abre y queda abierta hasta que se apague o se cierre. Al cambiarlo, vuelve a pedirlo."
    >
      {isLoading && (
        <div className="text-xs text-muted-foreground">Cargando máquinas…</div>
      )}
      {error && (
        <div className="text-xs text-destructive">No se pudieron cargar las máquinas: {(error as Error).message}</div>
      )}
      <div className="space-y-1.5">
        {data?.map((m) => {
          const current = edits[m.id] ?? m.access_code ?? "";
          const dirty = edits[m.id] !== undefined && edits[m.id] !== (m.access_code ?? "");
          const visible = reveal[m.id] ?? false;
          return (
            <div key={m.id} className="rounded-md border border-border bg-background p-1.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 min-w-[58px] items-center justify-center rounded-md bg-primary/10 px-2 text-[11px] font-bold text-primary">
                  {m.codigo}
                </span>
                <span className="flex-1 truncate text-xs text-muted-foreground" title={m.nombre}>
                  {m.nombre}
                </span>
                <div className="relative">
                  <input
                    type={visible ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={8}
                    value={current}
                    onChange={(e) =>
                      setEdits((prev) => ({ ...prev, [m.id]: e.target.value.replace(/\s/g, "") }))
                    }
                    placeholder="••••"
                    className="h-8 w-28 rounded-md border border-input bg-background px-2 text-center font-mono text-sm tracking-widest text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setReveal((r) => ({ ...r, [m.id]: !visible }))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-accent"
                  title={visible ? "Ocultar" : "Mostrar"}
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!dirty || current.length < 4 || saveMutation.isPending}
                  onClick={() => saveMutation.mutate({ id: m.id, code: current })}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
                >
                  <Lock className="h-3 w-3" /> Guardar
                </button>
              </div>
              {(MAQUINAS_CON_VISOR as readonly string[]).includes(m.codigo) ? (
                <div className="mt-1 flex items-center gap-1.5 pl-[66px]">
                  <code
                    className="flex-1 truncate font-mono text-[10px] text-muted-foreground"
                    title={enlaceVisor(`maquina=${m.codigo}`, undefined)}
                  >
                    {enlaceVisor(`maquina=${m.codigo}`, undefined)}
                  </code>
                  <button
                    type="button"
                    onClick={async () => {
                      const url = enlaceVisor(`maquina=${m.codigo}`, undefined);
                      try {
                        await navigator.clipboard.writeText(url);
                        toast.success(`URL ${m.codigo} copiada`);
                      } catch {
                        toast.error("No se pudo copiar");
                      }
                    }}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[11px] font-semibold text-muted-foreground hover:bg-accent hover:text-foreground"
                    title="Copiar URL de la pantalla de esta máquina"
                  >
                    <Copy className="h-3 w-3" /> Copiar URL
                  </button>
                </div>
              ) : (
                <div className="mt-1 pl-[66px] text-[10px] text-muted-foreground" title="Máquina de pruebas: sin visor operativo">
                  Sin visor operativo (máquina de pruebas)
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Mantén estos PIN confidenciales: quien los tenga puede ver el visor sin iniciar sesión.
        </span>
      </div>
    </Card>
  );
}


// ---------------------------------------------------------------------------
// URLs de rotación automática (2 monitores) con PIN independiente de 4 dígitos.
// ---------------------------------------------------------------------------
const MONITORES = [
  { id: "a", label: "Monitor A", inicio: "MP-01" },
  { id: "b", label: "Monitor B", inicio: "MP-06" },
] as const;

/** NIP vigentes de los monitores A/B; los carruseles 1/2 usan los mismos. */
function useNipsMonitores() {
  return useQuery({
    queryKey: ["monitor-access-codes"],
    queryFn: async () => {
      const { data: rows, error: err } = await supabase
        .from("monitor_access_codes")
        .select("monitor_id, access_code");
      if (err) throw err;
      return new Map((rows ?? []).map((r) => [r.monitor_id, r.access_code]));
    },
  });
}

function CarouselUrlsCard() {
  const nips = useNipsMonitores();
  const { data: claves } = useClavesVisores(true);
  return (
    <section className="space-y-3 border-t border-border pt-4">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground"><Monitor className="h-4 w-4 text-primary" />Carruseles · 1 minuto</h3>
      {Object.entries(VISION_CAROUSELS).map(([id, machines]) => {
        const conNip = id === "1" || id === "2";
        const monitor = id === "1" ? "a" : "b";
        const nip = nips.data?.get(monitor);
        const url = enlaceVisor(`carrusel=${id}`, conNip ? undefined : claves?.[`carrusel:${id}`]);
        return (
          <div key={id} className="space-y-1 border-b border-border pb-3">
            <div className="text-xs font-semibold text-foreground">Visor {id} · {machines.join(" → ")}</div>
            {conNip ? (
              <p className="text-xs text-muted-foreground">
                NIP de acceso:{" "}
                {nip ? (
                  <strong className="font-mono text-sm tracking-widest text-foreground">{nip}</strong>
                ) : nips.isLoading ? "Cargando…" : nips.error ? "no se pudo cargar" : "sin registrar"}
                {" · "}es el mismo del Monitor {monitor.toUpperCase()}; se pide en cada nueva apertura.
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">Acceso con clave en el enlace.</p>
            )}
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 break-all text-xs text-muted-foreground">{url}</code>
              <Button variant="outline" size="icon" title={`Copiar enlace del visor ${id}`} aria-label={`Copiar enlace del visor ${id}`} onClick={async () => {
                try {
                  await navigator.clipboard.writeText(url);
                  toast.success(`Enlace del visor ${id} copiado`);
                } catch {
                  toast.error("No se pudo copiar el enlace");
                }
              }}><Copy /></Button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

function MonitorUrlsCard() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [reveal, setReveal] = useState<Record<string, boolean>>({});

  const { data, isLoading, error } = useNipsMonitores();

  const saveMutation = useMutation({
    mutationFn: async ({ id, code }: { id: string; code: string }) => {
      const { error: err } = await supabase
        .from("monitor_access_codes")
        .upsert({ monitor_id: id, access_code: code }, { onConflict: "monitor_id" });
      if (err) throw err;
    },
    onSuccess: (_d, vars) => {
      toast.success("Código actualizado");
      setEdits((e) => {
        const { [vars.id]: _omit, ...rest } = e;
        return rest;
      });
      qc.invalidateQueries({ queryKey: ["monitor-access-codes"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  async function copy(text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copiada`);
    } catch {
      toast.error("No se pudo copiar");
    }
  }

  return (
    <Card
      icon={Monitor}
      title="URLs de monitores · Rotación automática"
      desc="Los monitores A y B solicitan su NIP cada vez que se abren de nuevo, sin iniciar sesión. Permanecen abiertos durante su uso. Cambio de máquina cada 60 s."
    >
      {isLoading && <div className="text-xs text-muted-foreground">Cargando…</div>}
      {error && (
        <div className="text-xs text-destructive">No se pudieron cargar los códigos: {(error as Error).message}</div>
      )}
      <div className="space-y-2">
        {MONITORES.map((m) => {
          const url = enlaceVisor(`maquina=${m.inicio}&auto=1&v=${m.id}`, undefined);
          const saved = data?.get(m.id) ?? "";
          const current = edits[m.id] ?? saved;
          const dirty = edits[m.id] !== undefined && edits[m.id] !== saved;
          const visible = reveal[m.id] ?? false;
          return (
            <div key={m.id} className="rounded-md border border-border bg-background p-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 min-w-[84px] items-center justify-center rounded-md bg-primary/10 px-2 text-[11px] font-bold text-primary">
                  {m.label}
                </span>
                <code className="flex-1 truncate font-mono text-[11px] text-foreground" title={url}>
                  {url}
                </code>
                <button
                  type="button"
                  onClick={() => void copy(url, `URL ${m.label}`)}
                  className="inline-flex h-8 items-center rounded-md border border-border bg-background px-2 text-[11px] text-muted-foreground hover:bg-accent hover:text-foreground"
                  title="Copiar URL"
                >
                  Copiar
                </button>
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="text-[11px] text-muted-foreground">PIN de acceso</span>
                <input
                  type={visible ? "text" : "password"}
                  inputMode="numeric"
                  maxLength={4}
                  value={current}
                  onChange={(e) =>
                    setEdits((prev) => ({ ...prev, [m.id]: e.target.value.replace(/\D/g, "").slice(0, 4) }))
                  }
                  placeholder="••••"
                  className="h-8 w-24 rounded-md border border-input bg-background px-2 text-center font-mono text-sm tracking-widest text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => ({ ...r, [m.id]: !visible }))}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-background text-muted-foreground hover:bg-accent"
                  title={visible ? "Ocultar" : "Mostrar"}
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!dirty || current.length !== 4 || saveMutation.isPending}
                  onClick={() => saveMutation.mutate({ id: m.id, code: current })}
                  className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
                >
                  <Lock className="h-3 w-3" /> Guardar
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Cada monitor recorre las máquinas en distinto orden para no repetir la misma al mismo
          tiempo. Mantén los enlaces confidenciales.
        </span>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Destinatarios del reporte de cierre de turno (lista independiente por planta).
// Solo administradores. No envía nada por sí solo: define a quién se enviará.
// ---------------------------------------------------------------------------
type PlantaDest = {
  planta_id: string;
  codigo: string;
  nombre: string;
  destinatarios: string;
  activo: boolean;
};

function parseCorreos(texto: string): string[] {
  return texto
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function fmtFechaEnvio(fecha: string) {
  const [year, month, day] = fecha.split("-");
  if (!year || !month || !day) return fecha;
  return `${day}/${month}/${year}`;
}

function fmtHoraEnvio(hora: string) {
  return hora.slice(0, 5);
}

function estadoEnvioCls(estado: ReporteTurnoEnvio["estado"]) {
  if (estado === "confirmado") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (estado === "pendiente") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-destructive/30 bg-destructive/10 text-destructive";
}

function estadoEnvioLabel(estado: ReporteTurnoEnvio["estado"]) {
  if (estado === "confirmado") return "Confirmado";
  if (estado === "pendiente") return "Pendiente";
  return "Fallido";
}

function HistorialEnviosTurnoCard() {
  const { session } = useAuth();
  const listEnviosFn = useServerFn(listEnviosCierreTurno);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["reporte-turno-envios"],
    queryFn: () => listEnviosFn(),
    enabled: !!session?.access_token,
    retry: false,
    refetchInterval: 60_000,
  });

  return (
    <Card
      icon={Clock3}
      title="Historial · Envíos de cierre de turno"
      desc="Últimos registros por destinatario, con estado confirmado, pendiente o fallido."
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">Se actualiza automáticamente cada minuto.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex h-8 shrink-0 items-center rounded-md border border-border bg-background px-2.5 text-[11px] font-semibold text-muted-foreground hover:bg-accent disabled:opacity-50"
        >
          {isFetching ? "Actualizando…" : "Actualizar"}
        </button>
      </div>
      {isLoading && <div className="text-xs text-muted-foreground">Cargando historial…</div>}
      {error && <div className="text-xs text-destructive">No se pudo cargar el historial: {(error as Error).message}</div>}
      {!isLoading && !error && (data?.length ?? 0) === 0 && (
        <div className="rounded-md border border-dashed border-border bg-background p-3 text-xs text-muted-foreground">
          Aún no hay envíos registrados. Los próximos cierres de turno aparecerán aquí.
        </div>
      )}
      {(data?.length ?? 0) > 0 && (
        <div className="max-h-80 overflow-auto rounded-md border border-border bg-background">
          <table className="w-full min-w-[620px] text-xs">
            <thead className="sticky top-0 bg-muted text-[10px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-2 py-2 text-left">Fecha</th>
                <th className="px-2 py-2 text-left">Hora</th>
                <th className="px-2 py-2 text-left">Turno</th>
                <th className="px-2 py-2 text-left">Destinatario</th>
                <th className="px-2 py-2 text-left">Estado</th>
              </tr>
            </thead>
            <tbody>
              {data?.map((envio) => (
                <tr key={envio.id} className="border-t border-border align-top">
                  <td className="px-2 py-2 tabular-nums text-foreground">{fmtFechaEnvio(envio.fecha)}</td>
                  <td className="px-2 py-2 tabular-nums text-foreground">{fmtHoraEnvio(envio.hora)}</td>
                  <td className="px-2 py-2 font-semibold text-foreground">{envio.turno}</td>
                  <td className="px-2 py-2 text-foreground">{envio.destinatario}</td>
                  <td className="px-2 py-2">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${estadoEnvioCls(envio.estado)}`}
                      title={envio.error ?? envio.proveedor_id ?? envio.asunto}
                    >
                      {estadoEnvioLabel(envio.estado)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function DestinatariosTurnoCard() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<string, { destinatarios?: string; activo?: boolean }>>({});
  const [nuevos, setNuevos] = useState<Record<string, string>>({});

  const agregarCorreo = (plantaId: string, correosActuales: string[]) => {
    const raw = (nuevos[plantaId] ?? "").trim().toLowerCase();
    if (!raw) return;
    const nuevosCorreos = raw
      .split(/[,;\s]+/)
      .map((c) => c.trim())
      .filter(Boolean);
    const invalido = nuevosCorreos.find((c) => !EMAIL_RE.test(c));
    if (invalido) {
      toast.error(`Correo no válido: ${invalido}`);
      return;
    }
    const combinados = [...correosActuales];
    for (const c of nuevosCorreos) {
      if (combinados.some((x) => x.toLowerCase() === c)) {
        toast.info(`${c} ya está en la lista`);
        continue;
      }
      combinados.push(c);
    }
    setEdits((prev) => ({
      ...prev,
      [plantaId]: { ...prev[plantaId], destinatarios: combinados.join(", ") },
    }));
    setNuevos((prev) => ({ ...prev, [plantaId]: "" }));
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ["reporte-turno-destinatarios"],
    queryFn: async (): Promise<PlantaDest[]> => {
      const [{ data: plantas, error: pErr }, { data: rows, error: rErr }] = await Promise.all([
        supabase.from("plantas").select("id, codigo, nombre").order("codigo"),
        supabase.from("reporte_turno_destinatarios").select("planta_id, destinatarios, activo"),
      ]);
      if (pErr) throw pErr;
      if (rErr) throw rErr;
      const byPlanta = new Map((rows ?? []).map((r) => [r.planta_id, r]));
      return (plantas ?? []).map((p) => {
        const row = byPlanta.get(p.id);
        return {
          planta_id: p.id,
          codigo: p.codigo,
          nombre: p.nombre,
          destinatarios: row?.destinatarios ?? "",
          activo: row?.activo ?? true,
        };
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (row: { planta_id: string; destinatarios: string; activo: boolean }) => {
      const { error: err } = await supabase
        .from("reporte_turno_destinatarios")
        .upsert(
          {
            planta_id: row.planta_id,
            destinatarios: row.destinatarios,
            activo: row.activo,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "planta_id" },
        );
      if (err) throw err;
    },
    onSuccess: (_d, vars) => {
      toast.success("Destinatarios guardados");
      setEdits((e) => {
        const { [vars.planta_id]: _omit, ...rest } = e;
        return rest;
      });
      qc.invalidateQueries({ queryKey: ["reporte-turno-destinatarios"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Card
      icon={Mail}
      title="Correos · Reporte de cierre de turno"
      desc="Lista independiente por planta. Se enviará 1 minuto antes de cada cierre de turno (T1, T2, T3)."
    >
      {isLoading && <div className="text-xs text-muted-foreground">Cargando plantas…</div>}
      {error && (
        <div className="text-xs text-destructive">No se pudieron cargar los destinatarios: {(error as Error).message}</div>
      )}
      <div className="space-y-2">
        {data?.map((p) => {
          const edit = edits[p.planta_id] ?? {};
          const destinatarios = edit.destinatarios ?? p.destinatarios;
          const activo = edit.activo ?? p.activo;
          const dirty = destinatarios !== p.destinatarios || activo !== p.activo;
          const correos = parseCorreos(destinatarios);
          const invalidos = correos.filter((c) => !EMAIL_RE.test(c));
          return (
            <div key={p.planta_id} className="rounded-md border border-border bg-background p-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 min-w-[58px] items-center justify-center rounded-md bg-primary/10 px-2 text-[11px] font-bold text-primary">
                  {p.codigo}
                </span>
                <span className="flex-1 truncate text-xs text-muted-foreground" title={p.nombre}>
                  {p.nombre}
                </span>
                <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <input
                    type="checkbox"
                    checked={activo}
                    onChange={(e) =>
                      setEdits((prev) => ({
                        ...prev,
                        [p.planta_id]: { ...prev[p.planta_id], activo: e.target.checked },
                      }))
                    }
                  />
                  Activo
                </label>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {correos.length === 0 && (
                  <span className="text-[11px] italic text-muted-foreground">Sin destinatarios</span>
                )}
                {correos.map((c, i) => {
                  const malo = !EMAIL_RE.test(c);
                  return (
                    <span
                      key={`${c}-${i}`}
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] ${
                        malo
                          ? "border-destructive/40 bg-destructive/10 text-destructive"
                          : "border-border bg-muted/60 text-foreground"
                      }`}
                    >
                      {c}
                      <button
                        type="button"
                        title="Quitar"
                        onClick={() =>
                          setEdits((prev) => ({
                            ...prev,
                            [p.planta_id]: {
                              ...prev[p.planta_id],
                              destinatarios: correos.filter((_, idx) => idx !== i).join(", "),
                            },
                          }))
                        }
                        className="rounded-full p-0.5 hover:bg-destructive/20 hover:text-destructive"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  );
                })}
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <input
                  type="email"
                  value={nuevos[p.planta_id] ?? ""}
                  onChange={(e) => setNuevos((prev) => ({ ...prev, [p.planta_id]: e.target.value }))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      agregarCorreo(p.planta_id, correos);
                    }
                  }}
                  placeholder="nuevo@empresa.com"
                  className="h-8 flex-1 rounded-md border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  onClick={() => agregarCorreo(p.planta_id, correos)}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md border border-primary/40 bg-primary/10 px-2.5 text-[11px] font-semibold text-primary hover:bg-primary/20"
                >
                  <Plus className="h-3 w-3" /> Agregar
                </button>
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-[10px] text-muted-foreground">
                  {correos.length} destinatario(s).
                  {invalidos.length > 0 && (
                    <span className="ml-1 font-semibold text-destructive">
                      Revisa: {invalidos.join(", ")}
                    </span>
                  )}
                  {dirty && <span className="ml-1 font-semibold text-amber-600">Cambios sin guardar</span>}
                </p>
                <button
                  type="button"
                  disabled={!dirty || invalidos.length > 0 || saveMutation.isPending}
                  onClick={() =>
                    saveMutation.mutate({ planta_id: p.planta_id, destinatarios, activo })
                  }
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-primary px-3 text-[11px] font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40"
                >
                  <Save className="h-3 w-3" /> Guardar
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-800">
        <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Todos los destinatarios activos reciben el mismo reporte consolidado con MP-01, MP-04,
          MP-05, MP-06 y MP-07. El envío automático está activo: 14:59, 22:59 y 06:59 (hora planta).
        </span>
      </div>
    </Card>
  );
}

const HORAS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTOS_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
function Hora24Input({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [hh = "00", mm = "00"] = (value || "00:00").split(":");
  const cls = "flex-1 rounded-md border border-input bg-background px-2 py-1.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-ring";
  return (
    <div className="flex w-full items-center gap-1">
      <select aria-label="Hora (24 h)" value={hh.padStart(2, "0")} onChange={(e) => onChange(`${e.target.value}:${mm.slice(0, 2)}`)} className={cls}>
        {HORAS_24.map((h) => <option key={h} value={h}>{h}</option>)}
      </select>
      <span className="text-sm text-muted-foreground">:</span>
      <select aria-label="Minutos" value={mm.slice(0, 2)} onChange={(e) => onChange(`${hh.padStart(2, "0")}:${e.target.value}`)} className={cls}>
        {MINUTOS_60.map((m) => <option key={m} value={m}>{m}</option>)}
      </select>
      <span className="text-xs text-muted-foreground">h</span>
    </div>
  );
}
