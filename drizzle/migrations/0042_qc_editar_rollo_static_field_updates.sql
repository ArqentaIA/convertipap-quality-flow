DO $migration$
DECLARE
  definition text;
  old_fragment text := $old$      EXECUTE format('SELECT %I::text FROM public.muestras_calidad WHERE id = $1', v_clave)
        INTO v_txt_old USING _muestra_id;
      IF v_txt_old IS DISTINCT FROM v_txt_new THEN
        EXECUTE format('UPDATE public.muestras_calidad SET %I = $1, updated_at = now() WHERE id = $2', v_clave)
          USING v_txt_new, _muestra_id;$old$;
  new_fragment text := $new$      SELECT CASE v_clave
               WHEN 'operador' THEN m.operador::text
               WHEN 'jefe_maquina' THEN m.jefe_maquina::text
               WHEN 'analista' THEN m.analista::text
               WHEN 'observaciones_generales' THEN m.observaciones_generales::text
               WHEN 'sku_sap' THEN m.sku_sap::text
             END
        INTO v_txt_old
        FROM public.muestras_calidad m WHERE m.id = _muestra_id;
      IF v_txt_old IS DISTINCT FROM v_txt_new THEN
        CASE v_clave
          WHEN 'operador' THEN
            UPDATE public.muestras_calidad SET operador = v_txt_new, updated_at = now() WHERE id = _muestra_id;
          WHEN 'jefe_maquina' THEN
            UPDATE public.muestras_calidad SET jefe_maquina = v_txt_new, updated_at = now() WHERE id = _muestra_id;
          WHEN 'analista' THEN
            UPDATE public.muestras_calidad SET analista = v_txt_new, updated_at = now() WHERE id = _muestra_id;
          WHEN 'observaciones_generales' THEN
            UPDATE public.muestras_calidad SET observaciones_generales = v_txt_new, updated_at = now() WHERE id = _muestra_id;
          WHEN 'sku_sap' THEN
            UPDATE public.muestras_calidad SET sku_sap = v_txt_new, updated_at = now() WHERE id = _muestra_id;
          ELSE
            RAISE EXCEPTION 'Campo de edición no permitido.';
        END CASE;$new$;
BEGIN
  definition := pg_get_functiondef('public.qc_editar_rollo(uuid,jsonb,text)'::regprocedure);
  IF strpos(definition, old_fragment) = 0 THEN
    RAISE EXCEPTION 'La definición de qc_editar_rollo cambió; revisar antes de aplicar.';
  END IF;
  definition := replace(definition, old_fragment, new_fragment);
  IF definition ~* '\mEXECUTE\M' THEN
    RAISE EXCEPTION 'Persisten instrucciones dinámicas en qc_editar_rollo.';
  END IF;
  EXECUTE definition;
END;
$migration$;