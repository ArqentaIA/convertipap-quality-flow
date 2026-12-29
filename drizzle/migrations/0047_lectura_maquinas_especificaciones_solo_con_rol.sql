DROP POLICY IF EXISTS cat_read ON public.maquinas;
CREATE POLICY cat_read ON public.maquinas FOR SELECT TO authenticated USING ((select public.tiene_rol_asignado()));

DROP POLICY IF EXISTS cat_read ON public.producto_especificaciones;
CREATE POLICY cat_read ON public.producto_especificaciones FOR SELECT TO authenticated USING ((select public.tiene_rol_asignado()));