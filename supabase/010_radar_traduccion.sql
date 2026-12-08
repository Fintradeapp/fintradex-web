-- FintradeX · 010: solo se traducen las notas de dominio público (Reserva Federal, SEC, BEA).
-- BCE, Banco de Inglaterra, ESMA y CNMV permiten reproducir sus notas sin alterarlas: se muestran en su idioma.
drop function if exists public.fx_radar_pendientes(int);
create or replace function public.fx_radar_pendientes(p_limite int, p_fuentes text[]) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titular', datos->>'titular', 'resumen', datos->>'resumen') order by publicada desc), '[]')
  from (select * from fx.radar_noticias where traduccion is null and (datos->>'idioma') = 'en' and fuente = any(coalesce(p_fuentes, '{}'))
        and publicada > now() - interval '48 hours'
        order by publicada desc limit least(greatest(p_limite, 1), 50)) x
$$;
alter function public.fx_radar_pendientes(int, text[]) set search_path = public, pg_temp;
revoke all on function public.fx_radar_pendientes(int, text[]) from public, anon, authenticated;
grant execute on function public.fx_radar_pendientes(int, text[]) to service_role;
update fx.radar_noticias set traduccion = null where traduccion is not null and fuente <> all('{fed,sec,bea}');
