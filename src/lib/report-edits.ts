export type ReportEdit = { folio: string; campo: string; cintaId?: string; posicion?: number };
export const EDITED_CELL_ARGB = 'FF0070C0';
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const aliases: Record<string, string[]> = {
  producto: ['producto','calidad','codigo','codigoproducto','productocodigo','claveproducto'],
  descripcion_sap: ['descripcion','descripcionsap','productonombre','nombreproducto'],
  sku_sap: ['skusap','sku'], sku: ['skusap','sku'],
  dictamen: ['dictamen','estado','estatus','estadodictamen'], estado: ['dictamen','estado','estatus'],
  observaciones_generales: ['observaciones','observacionesgenerales'],
  proveedor_nombre: ['proveedor'], producto_codigo: ['calidad','producto','codigo'],
  peso: ['peso','pesokg','pesobobinakg','pesobobina','pesorollo','pesorollokg'],
  peso_bobina: ['peso','pesobobinakg','pesobobina','pesorollokg'],
  ancho_util: ['anchoutil','ancho'], anchoUtil: ['anchoutil','ancho'],
  blancuraR457: ['blancurar457','r457'], r457: ['blancurar457','r457'],
  blancuraA: ['a','blancuraa'], a: ['a','blancuraa'], blancuraB: ['b','blancurab'], b: ['b','blancurab'],
  peso_base: ['pesobase'],
  posicion: ['pos','posicion'],
  lote_logistico_pza: ['idsap','ndeidsap','nodeidsap','lotelogisticopza'],
  peso_real_kg: ['peso','pesokg','pesorealkg','pesocintakg'],
  estatus_liberacion: ['estado','estatus','estatusliberacion','estadodictamen'],
  'pesaje_rollo:peso_neto': ['peso','pesokg','pesobobinakg','pesorollo','pesorollokg'],
  'cortes_bobina:peso_origen': ['peso','pesokg','pesobobinakg','pesorollo','pesorollokg'],
};
export function isEditedColumn(campo: string, header: string) {
  const key = campo.startsWith('variable:') ? campo.slice(9) : campo.startsWith('valores.') ? campo.slice(8) : campo;
  const label = normalize(header).replace(/cm$|gr$|g$|mm$|porcentaje$/,'');
  return (aliases[key] ?? [normalize(key)]).some(alias => alias === normalize(header) || alias === label);
}
export function editedCell(edits: readonly ReportEdit[], folio: string, header: string) {
  return edits.some(e => !e.cintaId && e.folio === folio && isEditedColumn(e.campo, header));
}
/** Excluye captura y compara solo campos realmente modificados en el respaldo. */
export function importedChangedFields(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const keys = ['fecha','proveedor_nombre','producto_codigo','sku','estado','planta_codigo','turno','analista','observaciones'];
  const fields = keys.filter(key => JSON.stringify(before[key] ?? null) !== JSON.stringify(after[key] ?? null));
  const a = (before.valores ?? {}) as Record<string, unknown>;
  const b = (after.valores ?? {}) as Record<string, unknown>;
  for (const key of new Set([...Object.keys(a),...Object.keys(b)])) {
    if (JSON.stringify(a[key] ?? null) !== JSON.stringify(b[key] ?? null)) fields.push(`valores.${key}`);
  }
  return fields;
}