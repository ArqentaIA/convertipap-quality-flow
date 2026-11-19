DO $migration$
DECLARE definition text;
BEGIN
  SELECT pg_get_functiondef('public.qc_puede_editar_rollo(uuid)'::regprocedure) INTO definition;
  IF position('IF now() > v_expira THEN' in definition)=0 THEN RAISE EXCEPTION 'Regla QC inesperada'; END IF;
  definition := replace(definition, 'IF now() > v_expira THEN', 'IF (SELECT fuera_de_turno IS DISTINCT FROM false FROM public.muestras_calidad WHERE id = _muestra_id) AND now() > v_expira THEN');
  definition := replace(definition, 'v_expira := v_cap + interval ''36 hours'';', 'v_expira := CASE WHEN (SELECT fuera_de_turno IS DISTINCT FROM false FROM public.muestras_calidad WHERE id = _muestra_id) THEN v_cap + interval ''36 hours'' ELSE NULL END;');
  EXECUTE definition;
  SELECT pg_get_functiondef('public.pc_puede_editar_corte(uuid)'::regprocedure) INTO definition;
  IF position('IF now() > v_expira THEN' in definition)=0 THEN RAISE EXCEPTION 'Regla cortes inesperada'; END IF;
  definition := replace(definition, 'IF now() > v_expira THEN', 'IF false THEN');
  definition := replace(definition, 'v_expira := v_ref + interval ''36 hours'';', 'v_expira := NULL;');
  EXECUTE definition;
  SELECT pg_get_functiondef('public.imp_guardar(uuid,jsonb,integer,text)'::regprocedure) INTO definition;
  IF position('IF v.capturado_at IS NULL OR now()>v.capturado_at+interval ''36 hours'' THEN RAISE EXCEPTION ''Fuera de la ventana de 36 horas desde captura''; END IF;' in definition)=0 THEN RAISE EXCEPTION 'Regla importadas inesperada'; END IF;
  definition := replace(definition, 'IF v.capturado_at IS NULL OR now()>v.capturado_at+interval ''36 hours'' THEN RAISE EXCEPTION ''Fuera de la ventana de 36 horas desde captura''; END IF;', '');
  EXECUTE definition;
END $migration$;
COMMENT ON FUNCTION public.qc_puede_editar_rollo(uuid) IS 'Control de Calidad sin límite temporal; fuera de turno conserva 36 horas. Permisos sin cambios. Autorizado 19/11/2026.';
COMMENT ON FUNCTION public.pc_puede_editar_corte(uuid) IS 'Cortes sin límite temporal; permisos y lotes anulados sin cambios. Autorizado 19/11/2026.';
COMMENT ON FUNCTION public.imp_guardar(uuid,jsonb,integer,text) IS 'Importadas sin límite temporal; conserva permiso Calidad, motivo, revisión y auditoría. Autorizado 19/11/2026.';