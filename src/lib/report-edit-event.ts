/** A batch may share evento_id across several rolls; never merge their fields. */
export function reportEditEventKey(row: {evento_id: string | null; muestra_id: string; usuario_email: string | null; created_at: string}) {
  return row.evento_id ? `${row.evento_id}:${row.muestra_id}` : `legacy:${row.muestra_id}:${row.usuario_email}:${row.created_at.slice(0,16)}`;
}