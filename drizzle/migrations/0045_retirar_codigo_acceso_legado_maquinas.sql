DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.maquinas m
    LEFT JOIN public.maquina_access_codes c ON c.maquina_id = m.id
    WHERE m.access_code IS NOT NULL AND m.access_code IS DISTINCT FROM c.access_code
  ) THEN
    RAISE EXCEPTION 'Hay códigos legados sin respaldo en maquina_access_codes; no se retiran.';
  END IF;
END $$;

UPDATE public.maquinas SET access_code = NULL WHERE access_code IS NOT NULL;

COMMENT ON COLUMN public.maquinas.access_code IS 'DEPRECATED: reemplazada por maquina_access_codes.access_code (lectura restringida). No volver a poblar.';