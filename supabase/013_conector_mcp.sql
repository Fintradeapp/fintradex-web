-- FintradeX · 013: claves personales del conector MCP de SOLO LECTURA.
-- El alumno crea una clave en «Mi cuenta» para que Claude pueda LEER su cartera virtual, sus operaciones,
-- su diario y sus estadísticas. El conector no tiene ninguna herramienta que escriba: no crea órdenes,
-- no cierra posiciones y no cambia nada. Solo se guarda el hash SHA-256 de la clave, nunca la clave.
create table if not exists fx.claves_mcp (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  hash text not null unique check (hash ~ '^[0-9a-f]{64}$'),
  prefijo text not null check (char_length(prefijo) <= 16),
  nombre text not null check (char_length(nombre) between 1 and 40),
  creada timestamptz not null default now(),
  ultimo_uso timestamptz,
  ventana timestamptz not null default now(),
  llamadas int not null default 0,
  revocada timestamptz
);
create index if not exists claves_mcp_usuario on fx.claves_mcp (user_id);
alter table fx.claves_mcp enable row level security;
revoke all on fx.claves_mcp from anon, authenticated, public;
grant all on fx.claves_mcp to service_role;
grant all on sequence fx.claves_mcp_id_seq to service_role;

-- Crea una clave (como máximo 5 activas por persona).
create or replace function public.fx_mcp_crear(p_uid uuid, p_hash text, p_prefijo text, p_nombre text) returns jsonb language plpgsql as $$
declare k fx.claves_mcp;
begin
  if not exists (select 1 from fx.perfiles where id = p_uid) then perform fx._err('perfil', 'Completa primero tu perfil.'); end if;
  if coalesce(char_length(trim(p_nombre)), 0) not between 1 and 40 then perform fx._err('nombre', 'Ponle a la clave un nombre de 1 a 40 caracteres (por ejemplo, «Claude del portátil»).'); end if;
  if (select count(*) from fx.claves_mcp where user_id = p_uid and revocada is null) >= 5 then
    perform fx._err('limite', 'Ya tienes 5 claves activas. Revoca alguna antes de crear otra.');
  end if;
  insert into fx.claves_mcp (user_id, hash, prefijo, nombre) values (p_uid, p_hash, p_prefijo, trim(p_nombre)) returning * into k;
  return jsonb_build_object('id', k.id, 'prefijo', k.prefijo, 'nombre', k.nombre, 'creada', k.creada);
end $$;

create or replace function public.fx_mcp_claves(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'prefijo', prefijo, 'nombre', nombre, 'creada', creada, 'ultimo_uso', ultimo_uso) order by creada desc), '[]')
  from fx.claves_mcp where user_id = p_uid and revocada is null
$$;

create or replace function public.fx_mcp_revocar(p_uid uuid, p_id bigint) returns void language plpgsql as $$
begin
  update fx.claves_mcp set revocada = now() where id = p_id and user_id = p_uid and revocada is null;
  if not found then perform fx._err('clave', 'Esa clave no existe o ya estaba revocada.'); end if;
end $$;

-- Identifica a la persona por el hash de la clave y cuenta la llamada (máx. p_limite por hora y clave).
-- Devuelve null si la clave no existe o está revocada.
create or replace function public.fx_mcp_usuario(p_hash text, p_limite int) returns jsonb language plpgsql as $$
declare k fx.claves_mcp;
begin
  select * into k from fx.claves_mcp where hash = p_hash and revocada is null for update;
  if not found then return null; end if;
  if k.ventana < now() - interval '1 hour' then
    update fx.claves_mcp set ventana = now(), llamadas = 1, ultimo_uso = now() where id = k.id;
  elsif k.llamadas >= p_limite then
    return jsonb_build_object('uid', k.user_id, 'limite', true);
  else
    update fx.claves_mcp set llamadas = llamadas + 1, ultimo_uso = now() where id = k.id;
  end if;
  return jsonb_build_object('uid', k.user_id, 'limite', false);
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('fx_mcp_crear', 'fx_mcp_claves', 'fx_mcp_revocar', 'fx_mcp_usuario') loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
