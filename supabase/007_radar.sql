-- =====================================================================
-- FintradeX · 007: Radar de noticias con historial.
-- Guarda cada noticia la primera vez que el servidor la lee en su fuente (hora de recepción real),
-- para no perderla si la fuente deja de responder y para no mostrar duplicados.
-- La hora de publicación es la que da la fuente y no se modifica nunca.
-- Se puede ejecutar varias veces.
-- =====================================================================

create table if not exists fx.radar_noticias (
  id text primary key,
  fuente text not null,
  publicada timestamptz not null,
  recibida timestamptz not null default now(),
  datos jsonb not null,
  -- traducción automática fiel al español: {titular, resumen}
  traduccion jsonb
);
create index if not exists radar_noticias_publicada on fx.radar_noticias (publicada desc);
create index if not exists radar_noticias_sin_traducir on fx.radar_noticias (publicada desc) where traduccion is null and (datos->>'idioma') = 'en';

create table if not exists fx.radar_fuentes (
  id text primary key,
  nombre text not null,
  consultada timestamptz not null,
  ok boolean not null,
  elementos int not null default 0,
  error text,
  ultimo_ok timestamptz
);

-- Guarda noticias y el estado de las fuentes consultadas.
-- Si una noticia ya existe, se actualiza su texto (la fuente puede corregirlo) pero se conservan
-- la hora de publicación original y la hora de recepción.
create or replace function public.fx_radar_guardar(p_noticias jsonb, p_estados jsonb) returns void language plpgsql as $$
begin
  insert into fx.radar_noticias (id, fuente, publicada, datos)
  select n->>'id', n->'fuente'->>'id', (n->>'fecha')::timestamptz, n - 'recibida' - 'traduccion' - 'tambien'
  from jsonb_array_elements(coalesce(p_noticias, '[]')) n
  where n->>'id' is not null and n->>'fecha' is not null
  on conflict (id) do update set
    datos = excluded.datos || jsonb_build_object('fecha', fx.radar_noticias.datos->'fecha', 'fechaOriginal', fx.radar_noticias.datos->'fechaOriginal'),
    traduccion = case when excluded.datos->>'titular' is distinct from fx.radar_noticias.datos->>'titular'
                        or excluded.datos->>'resumen' is distinct from fx.radar_noticias.datos->>'resumen'
                      then null else fx.radar_noticias.traduccion end;

  insert into fx.radar_fuentes (id, nombre, consultada, ok, elementos, error, ultimo_ok)
  select e->>'id', e->>'nombre', (e->>'consultada')::timestamptz, (e->>'ok')::boolean, coalesce((e->>'elementos')::int, 0), e->>'error',
         case when (e->>'ok')::boolean then (e->>'consultada')::timestamptz end
  from jsonb_array_elements(coalesce(p_estados, '[]')) e
  on conflict (id) do update set nombre = excluded.nombre, consultada = excluded.consultada, ok = excluded.ok, elementos = excluded.elementos,
    error = excluded.error, ultimo_ok = coalesce(excluded.ultimo_ok, fx.radar_fuentes.ultimo_ok);

  delete from fx.radar_noticias where publicada < now() - interval '45 days';
end $$;

create or replace function public.fx_radar_estados() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'consultada', consultada, 'ok', ok, 'elementos', elementos,
    'error', error, 'ultimoOk', ultimo_ok)), '[]') from fx.radar_fuentes
$$;

-- Últimas noticias publicadas desde p_desde, de la más reciente a la más antigua.
create or replace function public.fx_radar_leer(p_desde timestamptz, p_limite int) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x.d order by x.publicada desc), '[]') from (
    select publicada, datos || jsonb_build_object('recibida', recibida, 'traduccion', traduccion) d
    from fx.radar_noticias where publicada >= p_desde order by publicada desc limit least(greatest(p_limite, 1), 1000)
  ) x
$$;

-- Noticias en inglés de las últimas 48 horas todavía sin traducir.
create or replace function public.fx_radar_pendientes(p_limite int, p_fuentes text[]) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titular', datos->>'titular', 'resumen', datos->>'resumen') order by publicada desc), '[]')
  from (select * from fx.radar_noticias where traduccion is null and (datos->>'idioma') = 'en' and fuente = any(coalesce(p_fuentes, '{}'))
        and publicada > now() - interval '48 hours'
        order by publicada desc limit least(greatest(p_limite, 1), 50)) x
$$;

create or replace function public.fx_radar_traducir(p_items jsonb) returns void language sql as $$
  update fx.radar_noticias r set traduccion = jsonb_build_object('titular', i->>'titular', 'resumen', coalesce(i->>'resumen', ''))
  from jsonb_array_elements(coalesce(p_items, '[]')) i
  where r.id = i->>'id' and coalesce(i->>'titular', '') <> ''
$$;

-- Seguridad: solo el servidor (clave secreta) accede.
alter table fx.radar_noticias enable row level security;
alter table fx.radar_fuentes enable row level security;
revoke all on fx.radar_noticias, fx.radar_fuentes from anon, authenticated, public;
grant all on fx.radar_noticias, fx.radar_fuentes to service_role;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'fx\_radar\_%' loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
