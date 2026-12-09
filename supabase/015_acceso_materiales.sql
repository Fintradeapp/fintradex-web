-- FintradeX · 015: el texto completo y los PDF de los materiales, solo para quien tiene acceso de compra.
-- Los usuarios registrados leen solo las secciones de muestra (src/lib/materiales.ts, MUESTRA).
-- Las altas en esta tabla las hace el servidor (o el titular a mano) cuando haya un sistema de venta.
create table if not exists fx.acceso_materiales (
  uid uuid primary key references auth.users (id) on delete cascade,
  origen text not null check (length(origen) between 1 and 60),
  creado timestamptz not null default now()
);
alter table fx.acceso_materiales enable row level security;
revoke all on fx.acceso_materiales from anon, authenticated, public;
grant all on fx.acceso_materiales to service_role;

create or replace function public.fx_acceso_materiales(p_uid uuid) returns boolean language sql stable as $$
  select exists (select 1 from fx.acceso_materiales where uid = p_uid)
$$;
alter function public.fx_acceso_materiales(uuid) set search_path = public, pg_temp;
revoke all on function public.fx_acceso_materiales(uuid) from public, anon, authenticated;
grant execute on function public.fx_acceso_materiales(uuid) to service_role;
