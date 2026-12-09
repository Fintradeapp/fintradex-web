-- FintradeX · 017: formulario de contacto. Sin sesión obligatoria; el servidor limita tamaños y frecuencia.
create table if not exists fx.contacto (
  id bigserial primary key,
  nombre text not null check (length(nombre) between 1 and 80),
  email text not null check (length(email) between 3 and 200 and email like '%_@_%._%'),
  asunto text not null check (asunto in ('general','privacidad','pack','contenido','error')),
  mensaje text not null check (length(mensaje) between 10 and 3000),
  uid uuid references auth.users (id) on delete set null,
  huella text not null,
  creado timestamptz not null default now(),
  atendido boolean not null default false
);
create index if not exists contacto_huella_creado on fx.contacto (huella, creado);
alter table fx.contacto enable row level security;
revoke all on fx.contacto from anon, authenticated, public;
grant all on fx.contacto to service_role;
grant usage, select on sequence fx.contacto_id_seq to service_role;

-- Guarda un mensaje. Máximo 5 por huella (hash de la IP) cada hora. Devuelve el id.
create or replace function public.fx_contacto(p_nombre text, p_email text, p_asunto text, p_mensaje text, p_uid uuid, p_huella text) returns bigint language plpgsql as $$
declare v bigint;
begin
  if (select count(*) from fx.contacto where huella = p_huella and creado > now() - interval '1 hour') >= 5 then
    raise exception 'limite|Has enviado demasiados mensajes. Espera una hora e inténtalo de nuevo.';
  end if;
  insert into fx.contacto (nombre, email, asunto, mensaje, uid, huella)
    values (trim(p_nombre), lower(trim(p_email)), p_asunto, trim(p_mensaje), p_uid, p_huella) returning id into v;
  return v;
end $$;
alter function public.fx_contacto(text, text, text, text, uuid, text) set search_path = public, pg_temp;
revoke all on function public.fx_contacto(text, text, text, text, uuid, text) from public, anon, authenticated;
grant execute on function public.fx_contacto(text, text, text, text, uuid, text) to service_role;
