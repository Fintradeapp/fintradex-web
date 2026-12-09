-- FintradeX · 016: lista de espera del pack de materiales.
-- Solo usuarios registrados (correo ya confirmado por la autenticación) y con consentimiento expreso.
-- La baja borra la fila; el consentimiento y su retirada quedan registrados en fx.consentimientos.
create table if not exists fx.lista_espera (
  uid uuid primary key references auth.users (id) on delete cascade,
  version text not null check (length(version) between 1 and 20),
  creado timestamptz not null default now()
);
alter table fx.lista_espera enable row level security;
revoke all on fx.lista_espera from anon, authenticated, public;
grant all on fx.lista_espera to service_role;

-- p_accion: 'estado' (sin cambios), 'alta' o 'baja'. Devuelve si el usuario queda apuntado.
create or replace function public.fx_lista_espera(p_uid uuid, p_accion text, p_version text default null) returns boolean language plpgsql as $$
begin
  if p_accion = 'alta' then
    if p_version is null then raise exception 'falta la versión del texto aceptado'; end if;
    insert into fx.lista_espera (uid, version) values (p_uid, p_version)
      on conflict (uid) do update set version = excluded.version;
    insert into fx.consentimientos (user_id, tipo, version, aceptado) values (p_uid, 'comunicaciones', 'lista_espera ' || p_version, true);
  elsif p_accion = 'baja' then
    if exists (select 1 from fx.lista_espera where uid = p_uid) then
      delete from fx.lista_espera where uid = p_uid;
      insert into fx.consentimientos (user_id, tipo, version, aceptado) values (p_uid, 'comunicaciones', 'lista_espera ' || coalesce(p_version, ''), false);
    end if;
  elsif p_accion <> 'estado' then
    raise exception 'acción no válida';
  end if;
  return exists (select 1 from fx.lista_espera where uid = p_uid);
end $$;
alter function public.fx_lista_espera(uuid, text, text) set search_path = public, pg_temp;
revoke all on function public.fx_lista_espera(uuid, text, text) from public, anon, authenticated;
grant execute on function public.fx_lista_espera(uuid, text, text) to service_role;
