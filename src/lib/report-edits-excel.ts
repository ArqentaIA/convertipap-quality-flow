import type { Workbook } from 'exceljs';
import { getReportEdits } from './report-edits.functions';
import { editedCell, isEditedColumn, EDITED_CELL_ARGB, type ReportEdit } from './report-edits';

const isFolioHeader = (s:string) => /^(?:n[.º°úumero\s]*\s*(?:de\s*)?)?rollo$/i.test(s.trim()) || /^(?:número|numero|núm\.|num\.|n[°º.])\s*(?:de\s*)?rollo$/i.test(s.trim());
const cellText = (cell: import('exceljs').Cell) => cell.value == null ? '' : cell.isMerged ? (cell.master.value == null ? '' : cell.master.text) : cell.text;
/** Every sheet/block keeps its original data and numeric types; only audited cells get blue fill. */
export async function markWorkbookEdits(wb: Workbook, imported = false, provided?: ReportEdit[]) {
  const blocks: {sheet:import('exceljs').Worksheet; start:number; col:number; headers:Map<number,string>}[] = [];
  wb.eachSheet(sheet=>sheet.eachRow(row=>row.eachCell(cell=>{
    if (!cell.isMerged && isFolioHeader(cellText(cell)) || cell.isMerged && cell.master.address === cell.address && isFolioHeader(cellText(cell))) {
      const headers = new Map<number,string>(); row.eachCell(c=>headers.set(Number(c.col),cellText(c)));
      blocks.push({sheet,start:row.number,col:Number(cell.col),headers});
    }
  })));
  const folios = [...new Set(blocks.flatMap(b=>{
    const stop = blocks.find(next=>next.sheet===b.sheet && next.start>b.start)?.start ?? b.sheet.rowCount+1;
    const found:string[]=[];
    for(let r=b.start+1;r<stop;r++) {const f=cellText(b.sheet.getCell(r,b.col)); if(/^\d+-[a-z0-9]+$/i.test(f))found.push(f);}
    return found;
  }))];
  if (!folios.length) return;
  const edits = provided ?? await getReportEdits({data:{folios,imported}});
  for(const block of blocks) {
    const stop=blocks.find(next=>next.sheet===block.sheet && next.start>block.start)?.start ?? block.sheet.rowCount+1;
    for(let r=block.start+1;r<stop;r++) {
      const folio=cellText(block.sheet.getCell(r,block.col));
      const tapeCol=[...block.headers].find(([,h])=>/^(id cinta|cinta_id)$/i.test(h))?.[0];
      const posCol=[...block.headers].find(([,h])=>/^(posición|posicion)$/i.test(h))?.[0];
      const tapeId=tapeCol ? block.sheet.getCell(r,tapeCol).text : null;
      const pos=posCol ? Number(block.sheet.getCell(r,posCol).value) : null;
      for(const [col,header] of block.headers) {
        const dynamic=/^(?:P|C)(\d+)(?:\b|\s|·)/i.exec(header);
        const tapeChanged=edits.some(e=> e.cintaId && e.folio===folio && (
          tapeId ? e.cintaId===tapeId && isEditedColumn(e.campo,header) :
          pos!=null ? e.posicion===pos && isEditedColumn(e.campo,header) :
          dynamic ? e.posicion===Number(dynamic[1]) && e.campo==='peso_real_kg' : false
        ));
        if(editedCell(edits,folio,header) || tapeChanged) {
        const cell=block.sheet.getCell(r,col);
        cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:EDITED_CELL_ARGB}};
        cell.font={...cell.font,color:{argb:'FFFFFFFF'}};
        }
      }
    }
  }
}
/** Preserve legacy workbook layouts while replacing the writer that discards cell styles. */
export async function downloadStyledWorkbook(source: unknown, filename: string) {
  const XLSX=await import('xlsx');
  const ExcelJS=(await import('exceljs')).default;
  const wb=new ExcelJS.Workbook();
  await wb.xlsx.load(XLSX.write(source as import('xlsx').WorkBook,{type:'array',bookType:'xlsx'}));
  await markWorkbookEdits(wb);
  await downloadWorkbook(wb,filename);
}
export async function downloadWorkbook(wb: Workbook, filename:string) {
  const buffer=await wb.xlsx.writeBuffer();
  const url=URL.createObjectURL(new Blob([buffer],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
  const link=document.createElement('a'); link.href=url;link.download=filename;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}