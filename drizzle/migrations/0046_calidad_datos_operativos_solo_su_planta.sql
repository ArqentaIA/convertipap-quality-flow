CREATE OR REPLACE FUNCTION public.actualizar_datos_operativos_lote_cintas(_lote_id uuid, _conductor_id uuid, _bobinadora_id uuid, _motivo text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_lote record;
  v_cond record;
  v_bob record;
  v_ant jsonb;
  v_new jsonb;
  v_plantas_lote uuid[];
  v_plantas_usuario uuid[];
BEGIN PERFORM public.imp_lote_access(_lote_id);
  PERFORM public._pc_require_access(v_uid);

  IF NOT (public.has_role(v_uid,'administrador')
       OR public.has_role(v_uid,'calidad')
       OR public.has_role(v_uid,'gerente_general')) THEN
    RAISE EXCEPTION 'Operación restringida a roles autorizados.' USING ERRCODE='42501';
  END IF;

  IF _motivo IS NULL OR length(trim(_motivo)) < 5 THEN
    RAISE EXCEPTION 'Motivo obligatorio (mínimo 5 caracteres).' USING ERRCODE='22023';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('lote:'||_lote_id::text));

  SELECT * INTO v_lote FROM public.pesajes_cintas_lotes WHERE id = _lote_id FOR UPDATE;
  IF v_lote.id IS NULL THEN
    RAISE EXCEPTION 'Lote no encontrado.' USING ERRCODE='P0002';
  END IF;

  -- Calidad: solo lotes de su planta. Un lote pertenece a la planta donde se cortó
  -- y, si es nacional, también a la planta que fabricó el rollo.
  IF NOT (public.has_role(v_uid,'administrador') OR public.has_role(v_uid,'gerente_general')) THEN
    SELECT array_agg(DISTINCT t.pid) INTO v_plantas_lote FROM (
      SELECT v_lote.planta_corte_id AS pid
      UNION SELECT mq.planta_id FROM public.muestras_calidad m JOIN public.maquinas mq ON mq.id = m.maquina_id WHERE m.id = v_lote.muestra_calidad_id
      UNION SELECT mq.planta_id FROM public.pesajes_bobina_madre pb JOIN public.maquinas mq ON mq.id = pb.maquina_id WHERE pb.id = v_lote.pesaje_bobina_madre_id
      UNION SELECT up.planta_id FROM public.user_plantas up WHERE up.user_id = v_lote.creado_por AND v_lote.planta_corte_id IS NULL
    ) t WHERE t.pid IS NOT NULL;

    v_plantas_usuario := public.user_allowed_planta_ids(v_uid);
    IF v_plantas_usuario IS NULL THEN
      -- Calidad sin planta asignada: la planta de las máquinas que tiene autorizadas.
      SELECT array_agg(DISTINCT mq.planta_id) INTO v_plantas_usuario
        FROM public.qc_edicion_permisos p
        JOIN public.profiles pr ON lower(pr.email) = lower(p.email)
        JOIN public.maquinas mq ON mq.codigo = p.maquina_codigo
       WHERE pr.id = v_uid AND p.activo;
    END IF;

    IF v_plantas_lote IS NOT NULL
       AND NOT (v_plantas_lote && coalesce(v_plantas_usuario, ARRAY[]::uuid[])) THEN
      RAISE EXCEPTION 'Este lote pertenece a otra planta; solo puede modificarlo Calidad de esa planta o un administrador.' USING ERRCODE='42501';
    END IF;
  END IF;

  IF v_lote.estado = 'anulado' THEN
    RAISE EXCEPTION 'Lote anulado.' USING ERRCODE='22023';
  END IF;

  SELECT id, nombre INTO v_cond FROM public.operarios WHERE id = _conductor_id AND activo = true;
  IF v_cond.id IS NULL THEN
    RAISE EXCEPTION 'Conductor no válido o inactivo.' USING ERRCODE='22023';
  END IF;

  SELECT id, nombre INTO v_bob FROM public.catalogo_bobinadoras WHERE id = _bobinadora_id AND activo = true;
  IF v_bob.id IS NULL THEN
    RAISE EXCEPTION 'Bobinadora no válida o inactiva.' USING ERRCODE='22023';
  END IF;

  v_ant := jsonb_build_object(
    'conductor_id', v_lote.conductor_id,
    'conductor_nombre', v_lote.conductor_nombre_snapshot,
    'bobinadora_id', v_lote.bobinadora_id,
    'bobinadora_nombre', v_lote.bobinadora_nombre_snapshot
  );
  v_new := jsonb_build_object(
    'conductor_id', v_cond.id,
    'conductor_nombre', v_cond.nombre,
    'bobinadora_id', v_bob.id,
    'bobinadora_nombre', v_bob.nombre
  );

  UPDATE public.pesajes_cintas_lotes
     SET conductor_id = v_cond.id,
         conductor_nombre_snapshot = v_cond.nombre,
         bobinadora_id = v_bob.id,
         bobinadora_nombre_snapshot = v_bob.nombre,
         actualizado_por = v_uid,
         updated_at = now()
   WHERE id = _lote_id;

  INSERT INTO public.pesajes_cintas_auditoria(lote_id, cinta_id, accion, valores_anteriores, valores_nuevos, motivo, realizado_por)
  VALUES (_lote_id, NULL, 'DATOS_OPERATIVOS_ACTUALIZADOS', v_ant, v_new, _motivo, v_uid);

  RETURN jsonb_build_object('ok', true, 'lote_id', _lote_id, 'anterior', v_ant, 'nuevo', v_new);
END;
$function$;