CREATE OR REPLACE FUNCTION public.pc_editar_cintas_corte_lote(_lote_id uuid, _cambios jsonb, _motivo text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE
  v_uid uuid := auth.uid(); v_lote record; v_perm jsonb; v_total numeric; v_n int; v_dup int;
  v_ids uuid[]; v_ch record; v_ant record; v_new_id uuid; v_ver int; v_res jsonb := '[]'::jsonb; v_norm text; v_pza text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'No autenticado.' USING ERRCODE='42501'; END IF;
  IF _motivo IS NULL OR length(trim(_motivo)) < 10 THEN
    RAISE EXCEPTION 'Motivo obligatorio (mínimo 10 caracteres).' USING ERRCODE='22023'; END IF;
  IF _cambios IS NULL OR jsonb_typeof(_cambios) <> 'array' OR jsonb_array_length(_cambios) = 0 THEN
    RAISE EXCEPTION 'No hay cambios por guardar.' USING ERRCODE='22023'; END IF;
  IF jsonb_array_length(_cambios) > 350 THEN RAISE EXCEPTION 'Demasiados cambios.' USING ERRCODE='22023'; END IF;

  IF EXISTS (SELECT 1 FROM public.pesajes_cintas c
              JOIN jsonb_to_recordset(_cambios) AS x(idempotency_key uuid) ON x.idempotency_key = c.idempotency_key) THEN
    RETURN jsonb_build_object('idempotent', true);
  END IF;

  v_perm := public.pc_puede_editar_corte(_lote_id);
  IF NOT COALESCE((v_perm->>'puede')::boolean, false) THEN
    RAISE EXCEPTION '%', v_perm->>'motivo' USING ERRCODE='42501'; END IF;

  PERFORM pg_advisory_xact_lock(hashtext('lote:'||_lote_id::text));
  SELECT * INTO v_lote FROM public.pesajes_cintas_lotes WHERE id = _lote_id FOR UPDATE;
  IF v_lote.id IS NULL THEN RAISE EXCEPTION 'Lote no encontrado.' USING ERRCODE='P0002'; END IF;
  v_norm := upper(btrim(COALESCE(v_lote.numero_rollo, '')));

  SELECT count(*), count(*) - count(DISTINCT x.cinta_id), array_agg(x.cinta_id)
    INTO v_n, v_dup, v_ids
    FROM jsonb_to_recordset(_cambios) AS x(cinta_id uuid);
  IF v_dup > 0 OR EXISTS (SELECT 1 FROM unnest(v_ids) u WHERE u IS NULL) THEN
    RAISE EXCEPTION 'Lista de cintas inválida.' USING ERRCODE='22023'; END IF;

  -- Validación de cada cambio
  FOR v_ch IN
    SELECT * FROM jsonb_to_recordset(_cambios) AS x(cinta_id uuid, posicion int, peso_cinta_kg numeric, ancho_util numeric,
      sku_sap text, uniones int, observaciones text, estatus text, idempotency_key uuid, id_sap text)
  LOOP
    IF v_ch.idempotency_key IS NULL THEN RAISE EXCEPTION 'Falta identificador de operación.' USING ERRCODE='22023'; END IF;
    IF v_ch.posicion IS NULL OR v_ch.posicion < 1 OR v_ch.posicion > 350 THEN
      RAISE EXCEPTION 'La posición debe estar entre 1 y 350.' USING ERRCODE='22023'; END IF;
    IF v_ch.peso_cinta_kg IS NULL OR v_ch.peso_cinta_kg <= 0 THEN RAISE EXCEPTION 'El peso debe ser mayor a 0.' USING ERRCODE='22023'; END IF;
    IF v_ch.ancho_util IS NULL OR v_ch.ancho_util <= 0 THEN RAISE EXCEPTION 'El ancho útil debe ser mayor a 0.' USING ERRCODE='22023'; END IF;
    IF v_ch.uniones IS NULL OR v_ch.uniones < 0 THEN RAISE EXCEPTION 'Uniones inválidas.' USING ERRCODE='22023'; END IF;
    IF v_ch.estatus IS NOT NULL AND v_ch.estatus NOT IN ('L','C','NC') THEN RAISE EXCEPTION 'Estatus inválido.' USING ERRCODE='22023'; END IF;
    IF length(btrim(COALESCE(v_ch.id_sap,''))) > 10 THEN
      RAISE EXCEPTION 'El N.º de ID SAP admite máximo 10 caracteres.' USING ERRCODE='22023'; END IF;
    IF length(COALESCE(v_ch.observaciones,'')) > 500 OR length(COALESCE(v_ch.sku_sap,'')) > 40 THEN
      RAISE EXCEPTION 'Texto demasiado largo.' USING ERRCODE='22023'; END IF;
    SELECT * INTO v_ant FROM public.pesajes_cintas WHERE id = v_ch.cinta_id FOR UPDATE;
    IF v_ant.id IS NULL OR v_ant.lote_id <> _lote_id THEN RAISE EXCEPTION 'Cinta no encontrada en este corte.' USING ERRCODE='P0002'; END IF;
    IF v_ant.estado <> 'registrada' THEN
      RAISE EXCEPTION 'La cinta ya fue modificada por otro usuario; recargue el detalle.' USING ERRCODE='40001'; END IF;
  END LOOP;

  -- Posiciones nuevas sin repetir entre sí
  SELECT x.posicion INTO v_dup FROM jsonb_to_recordset(_cambios) AS x(posicion int)
   GROUP BY x.posicion HAVING count(*) > 1 LIMIT 1;
  IF v_dup IS NOT NULL THEN
    RAISE EXCEPTION 'La posición C% está repetida.', v_dup USING ERRCODE='23505'; END IF;

  -- Posiciones nuevas sin chocar con otras cintas vigentes del mismo rollo (todas sus bajadas)
  SELECT c.posicion INTO v_dup
    FROM public.pesajes_cintas c
    JOIN public.pesajes_cintas_lotes l ON l.id = c.lote_id
   WHERE c.estado = 'registrada' AND NOT (c.id = ANY(v_ids))
     AND (c.lote_id = _lote_id
          OR (v_norm <> '' AND l.estado <> 'anulado' AND upper(btrim(l.numero_rollo)) = v_norm)
          OR (c.rollo_id IS NOT NULL AND c.rollo_id IN (SELECT rollo_id FROM public.pesajes_cintas WHERE id = ANY(v_ids))))
     AND c.posicion IN (SELECT x.posicion FROM jsonb_to_recordset(_cambios) AS x(posicion int))
   LIMIT 1;
  IF v_dup IS NOT NULL THEN
    RAISE EXCEPTION 'La posición C% ya está asignada a otra cinta de este rollo.', v_dup USING ERRCODE='23505'; END IF;

  SELECT COALESCE(SUM(peso_cinta_kg),0) INTO v_total FROM public.pesajes_cintas
   WHERE lote_id = _lote_id AND estado = 'registrada' AND NOT (id = ANY(v_ids));
  SELECT v_total + COALESCE(SUM(x.peso_cinta_kg),0) INTO v_total FROM jsonb_to_recordset(_cambios) AS x(peso_cinta_kg numeric);
  IF v_total > v_lote.peso_bobina_madre_neto_kg THEN
    RAISE EXCEPTION 'El peso acumulado de las cintas supera el peso neto de la bobina madre.' USING ERRCODE='22023'; END IF;

  -- Se liberan primero todas las posiciones anteriores para permitir intercambios
  UPDATE public.pesajes_cintas SET estado = 'sustituida', motivo_anulacion = trim(_motivo), actualizado_por = v_uid, updated_at = now()
   WHERE id = ANY(v_ids);

  FOR v_ch IN
    SELECT * FROM jsonb_to_recordset(_cambios) AS x(cinta_id uuid, posicion int, peso_cinta_kg numeric, ancho_util numeric,
      sku_sap text, uniones int, observaciones text, estatus text, idempotency_key uuid, id_sap text)
  LOOP
    SELECT * INTO v_ant FROM public.pesajes_cintas WHERE id = v_ch.cinta_id;
    v_ver := COALESCE(v_ant.version_etiqueta,1) + 1;
    -- ID SAP: si no se envía o llega vacío se conserva el registrado (nunca se borra)
    v_pza := COALESCE(NULLIF(btrim(COALESCE(v_ch.id_sap,'')),''), v_ant.lote_logistico_pza);
    INSERT INTO public.pesajes_cintas (lote_id, posicion, uniones, peso_cinta_kg, ancho_util, ancho_util_unidad,
      observaciones, sustituye_a_cinta_id, idempotency_key, creado_por, version_etiqueta,
      lote_logistico_pza, rollo_id, sku_sap, estatus_liberacion)
    VALUES (_lote_id, v_ch.posicion, v_ch.uniones, v_ch.peso_cinta_kg, v_ch.ancho_util, v_ant.ancho_util_unidad,
      NULLIF(trim(COALESCE(v_ch.observaciones,'')),''), v_ant.id, v_ch.idempotency_key, v_uid, v_ver,
      v_pza, v_ant.rollo_id, NULLIF(trim(COALESCE(v_ch.sku_sap,'')),''), v_ch.estatus)
    RETURNING id INTO v_new_id;

    INSERT INTO public.pesajes_cintas_auditoria(lote_id, cinta_id, accion, valores_anteriores, valores_nuevos, motivo, realizado_por)
    VALUES (_lote_id, v_new_id, 'CINTA_EDITADA_DETALLE',
      jsonb_build_object('cinta_id', v_ant.id, 'posicion', v_ant.posicion, 'peso_real_kg', v_ant.peso_cinta_kg, 'ancho_util', v_ant.ancho_util,
        'sku_sap', v_ant.sku_sap, 'lote_logistico_pza', v_ant.lote_logistico_pza, 'uniones', v_ant.uniones, 'observaciones', v_ant.observaciones,
        'estatus_liberacion', v_ant.estatus_liberacion, 'version_etiqueta', COALESCE(v_ant.version_etiqueta,1)),
      jsonb_build_object('cinta_id', v_new_id, 'posicion', v_ch.posicion, 'peso_real_kg', v_ch.peso_cinta_kg, 'ancho_util', v_ch.ancho_util,
        'sku_sap', NULLIF(trim(COALESCE(v_ch.sku_sap,'')),''), 'lote_logistico_pza', v_pza, 'uniones', v_ch.uniones,
        'observaciones', NULLIF(trim(COALESCE(v_ch.observaciones,'')),''), 'estatus_liberacion', v_ch.estatus, 'version_etiqueta', v_ver),
      trim(_motivo), v_uid);

    v_res := v_res || jsonb_build_object('cinta_id', v_new_id, 'posicion_anterior', v_ant.posicion,
                                         'posicion', v_ch.posicion, 'version_etiqueta', v_ver);
  END LOOP;

  UPDATE public.pesajes_cintas_lotes SET peso_total_cintas_kg = v_total,
         peso_pendiente_kg = peso_bobina_madre_neto_kg - v_total, actualizado_por = v_uid, updated_at = now()
   WHERE id = _lote_id;

  RETURN jsonb_build_object('cintas', v_res, 'cantidad', v_n);
END $$;

REVOKE ALL ON FUNCTION public.pc_editar_cintas_corte_lote(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pc_editar_cintas_corte_lote(uuid, jsonb, text) TO authenticated;