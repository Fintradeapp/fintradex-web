-- FintradeX · 014: materiales formativos (ebook, curso de Claude, casos y prompts) solo para usuarios registrados.
-- El contenido NO está en el repositorio (es público): vive aquí y solo lo sirve el servidor tras comprobar la sesión.
create table if not exists fx.materiales (
  libro text not null,
  seccion text not null,
  orden int not null,
  html text not null,
  actualizado timestamptz not null default now(),
  primary key (libro, seccion)
);
create table if not exists fx.materiales_pdf (
  id text not null,
  parte int not null,
  datos bytea not null,
  primary key (id, parte)
);
alter table fx.materiales enable row level security;
alter table fx.materiales_pdf enable row level security;
revoke all on fx.materiales, fx.materiales_pdf from anon, authenticated, public;
grant all on fx.materiales, fx.materiales_pdf to service_role;

create or replace function public.fx_material(p_libro text, p_seccion text) returns text language sql stable as $$
  select html from fx.materiales where libro = p_libro and seccion = p_seccion
$$;
create or replace function public.fx_material_pdf_partes(p_id text) returns int language sql stable as $$
  select count(*)::int from fx.materiales_pdf where id = p_id
$$;
create or replace function public.fx_material_pdf(p_id text, p_parte int) returns text language sql stable as $$
  select encode(datos, 'base64') from fx.materiales_pdf where id = p_id and parte = p_parte
$$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('fx_material', 'fx_material_pdf_partes', 'fx_material_pdf') loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
