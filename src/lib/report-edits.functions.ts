import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { readReportIdChunks } from './report-query-pages';
import { importedChangedFields, type ReportEdit } from './report-edits';

export const getReportEdits = createServerFn({method:'POST'})
  .middleware([requireSupabaseAuth])
  .inputValidator(d => z.object({folios:z.array(z.string().max(64)).max(50000), imported:z.boolean().default(false)}).parse(d))
  .handler(async ({data,context}): Promise<ReportEdit[]> => {
    const sb = context.supabase;
    if (!data.imported) {
      const rows = await readReportIdChunks(data.folios,(ids,from,to)=>sb.from('qc_ediciones_rollo').select('id,numero_rollo,campo').in('numero_rollo',ids).order('id').range(from,to));
      const mother = rows.flatMap(r=>r.numero_rollo ? [{folio:r.numero_rollo,campo:r.campo}] : []);
      const lots=await readReportIdChunks(data.folios,(ids,from,to)=>sb.from('pesajes_cintas_lotes').select('id,numero_rollo').in('numero_rollo',ids).order('id').range(from,to));
      const lotFolios=new Map(lots.map(l=>[l.id,l.numero_rollo]));
      const events=await readReportIdChunks(lots.map(l=>l.id),(ids,from,to)=>sb.from('pesajes_cintas_auditoria').select('id,lote_id,cinta_id,valores_anteriores,valores_nuevos').in('lote_id',ids).not('valores_anteriores','is',null).order('id').range(from,to));
      const tapes=await readReportIdChunks(lots.map(l=>l.id),(ids,from,to)=>sb.from('pesajes_cintas').select('id,lote_id,posicion,sustituye_a_cinta_id').in('lote_id',ids).order('id').range(from,to));
      const tapeEdits:ReportEdit[]=[];
      for(const tape of tapes) {
        const ancestors=new Set<string>([tape.id]);let old=tape.sustituye_a_cinta_id;
        while(old && !ancestors.has(old)){ancestors.add(old);old=tapes.find(t=>t.id===old)?.sustituye_a_cinta_id ?? null;}
        for(const event of events) {
          if(!event.cinta_id || !ancestors.has(event.cinta_id) || !event.valores_anteriores || !event.valores_nuevos)continue;
          const a=event.valores_anteriores as Record<string,unknown>,b=event.valores_nuevos as Record<string,unknown>;
          for(const campo of ['posicion','peso_real_kg','ancho_util','sku_sap','lote_logistico_pza','uniones','observaciones','estatus_liberacion']) {
            if(JSON.stringify(a[campo]??null)!==JSON.stringify(b[campo]??null)) tapeEdits.push({folio:lotFolios.get(tape.lote_id)??'',campo,cintaId:tape.id,posicion:tape.posicion});
          }
        }
      }
      return [...mother,...tapeEdits];
    }
    const bobinas = await readReportIdChunks(data.folios,(ids,from,to)=>sb.from('imp_bobinas').select('id,folio').in('folio',ids).order('id').range(from,to));
    const folios = new Map(bobinas.map(b=>[b.id,b.folio]));
    const events = await readReportIdChunks(bobinas.map(b=>b.id),(ids,from,to)=>sb.from('imp_eventos').select('id,bobina_id,antes,despues').in('bobina_id',ids).not('antes','is',null).order('id').range(from,to));
    return events.flatMap(e => {
      const folio = e.bobina_id ? folios.get(e.bobina_id) : null;
      if (!folio || !e.antes || !e.despues) return [];
      return importedChangedFields(e.antes as Record<string,unknown>,e.despues as Record<string,unknown>).map(campo=>({folio,campo}));
    });
  });