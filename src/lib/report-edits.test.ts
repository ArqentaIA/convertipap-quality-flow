import { describe,it,expect } from 'vitest';
import ExcelJS from 'exceljs';
import { editedCell,importedChangedFields,EDITED_CELL_ARGB } from './report-edits';
import { edicionVigente } from './edicion-vigencia';
import { markWorkbookEdits } from './report-edits-excel';
import { reportEditEventKey } from './report-edit-event';
describe('Reglas autorizadas de edición',()=>{
  it('No mezcla campos de rollos distintos corregidos en la misma autorización',()=>{const a={evento_id:'evento',muestra_id:'5429',usuario_email:null,created_at:'2026-11-17T21:38:00Z'};expect(reportEditEventKey(a)).not.toBe(reportEditEventKey({...a,muestra_id:'5431'}));});
  it('Control de Calidad permite editar después de 36 horas',()=>expect(edicionVigente('2026-01-01T00:00:00Z',false,Date.parse('2026-11-19T13:34:00Z'))).toBe(true));
  it('Fuera de turno conserva 36 horas inclusivas',()=>{const t=Date.parse('2026-11-17T00:00:00Z');expect(edicionVigente('2026-11-17T00:00:00Z',true,t+36*3600000)).toBe(true);expect(edicionVigente('2026-11-17T00:00:00Z',true,t+36*3600000+1)).toBe(false);});
  it('Marca solo el campo auditado incluso de una edición anterior',()=>{const e=[{folio:'5429-7',campo:'sku_sap'}];expect(editedCell(e,'5429-7','SKU SAP')).toBe(true);expect(editedCell(e,'5429-7','Peso')).toBe(false);expect(editedCell(e,'5431-7','SKU SAP')).toBe(false);});
  it('Importadas compara cambios reales sin señalar variables intactas',()=>expect(importedChangedFields({sku:null,valores:{peso_base:16,a:1}},{sku:'SSR101101285',valores:{peso_base:17,a:1}})).toEqual(['sku','valores.peso_base']));
  it('En cortes marca solo la posición y el dato corregido',async()=>{const wb=new ExcelJS.Workbook();const s=wb.addWorksheet('Cintas');s.addRow(['NÚM. DE ROLLO','P01 · 20 cm','P02 · 20 cm']);s.addRow(['5429-7',100,200]);await markWorkbookEdits(wb,false,[{folio:'5429-7',campo:'peso_real_kg',cintaId:'cinta1',posicion:2}]);expect(s.getCell('C2').fill).toMatchObject({fgColor:{argb:EDITED_CELL_ARGB}});expect(s.getCell('B2').fill).not.toMatchObject({fgColor:{argb:EDITED_CELL_ARGB}});expect(s.getCell('C2').value).toBe(200);});
  it('Excel conserva datos numéricos y colorea únicamente SKU editado',async()=>{const wb=new ExcelJS.Workbook();const s=wb.addWorksheet('Datos');s.addRow(['N.º Rollo','SKU SAP','Peso']);s.addRow(['5429-7','SSR101101285',100]);await markWorkbookEdits(wb,false,[{folio:'5429-7',campo:'sku_sap'}]);expect(s.getCell('B2').fill).toMatchObject({fgColor:{argb:EDITED_CELL_ARGB}});expect(s.getCell('C2').fill).not.toMatchObject({fgColor:{argb:EDITED_CELL_ARGB}});expect(s.getCell('C2').value).toBe(100);});
});