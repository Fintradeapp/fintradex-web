-- FintradeX · 008: Radar, de los medios de comunicación solo titular, fuente, hora y enlace.
-- Solo para proyectos que ya ejecutaron 007_radar.sql antes de este cambio (INSTALAR_TODO.sql ya lo incluye).
-- 1) Solo se traducen las noticias de fuentes oficiales.
create or replace function public.fx_radar_pendientes(p_limite int) returns jsonb language sql stable
set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titular', datos->>'titular', 'resumen', datos->>'resumen') order by publicada desc), '[]')
  from (select * from fx.radar_noticias where traduccion is null and (datos->>'idioma') = 'en' and (datos->'fuente'->>'oficial') = 'true'
        and publicada > now() - interval '48 hours'
        order by publicada desc limit least(greatest(p_limite, 1), 50)) x
$$;
-- 2) Borra los extractos, imágenes y traducciones de medios ya guardados.
update fx.radar_noticias
   set datos = (datos - 'imagen') || jsonb_build_object('resumen', ''), traduccion = null
 where (datos->'fuente'->>'oficial') is distinct from 'true';
update fx.radar_noticias set datos = datos - 'imagen' where datos ? 'imagen';
