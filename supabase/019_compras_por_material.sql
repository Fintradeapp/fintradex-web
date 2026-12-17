-- FintradeX · 019: venta de cada material por separado además del pack.
-- Cada compra guarda qué producto da: 'pack' (los cuatro) o uno de los materiales.
alter table fx.compras add column if not exists producto text
  check (producto is null or producto in ('pack', 'ebook', 'curso-claude', 'prompts', 'casos'));
update fx.compras set producto = 'pack' where da_acceso and producto is null;

-- Nueva firma con p_producto (opcional: sin él, da_acceso equivale a 'pack', como en 018).
drop function if exists public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text);
create or replace function public.fx_registrar_compra(p_sesion text, p_pago text, p_email text, p_enlace text,
  p_importe bigint, p_moneda text, p_da_acceso boolean, p_modo text, p_producto text default null) returns void language sql as $$
  insert into fx.compras (sesion, pago, email, enlace, importe, moneda, da_acceso, modo, producto)
  values (p_sesion, p_pago, lower(trim(p_email)), p_enlace, p_importe, lower(p_moneda),
          coalesce(p_da_acceso, false) or p_producto is not null, p_modo,
          coalesce(p_producto, case when p_da_acceso then 'pack' end))
  on conflict (sesion) do update set pago = coalesce(fx.compras.pago, excluded.pago), actualizado = now()
$$;
alter function public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text, text) set search_path = public, pg_temp;
revoke all on function public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text, text) from public, anon, authenticated;
grant execute on function public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text, text) to service_role;

-- Acceso al pack completo: alta manual (015) o compra pagada del pack con el correo confirmado de la cuenta.
create or replace function public.fx_acceso_materiales(p_uid uuid) returns boolean language sql stable as $$
  select exists (select 1 from fx.acceso_materiales where uid = p_uid)
      or exists (select 1 from auth.users u join fx.compras c on c.email = lower(u.email)
                 where u.id = p_uid and u.email_confirmed_at is not null and c.estado = 'pagada' and c.producto = 'pack')
$$;

-- Materiales a los que tiene acceso: los cuatro con el pack; si no, los comprados uno a uno.
create or replace function public.fx_materiales_con_acceso(p_uid uuid) returns text[] language sql stable as $$
  select case when public.fx_acceso_materiales(p_uid) then array['ebook', 'curso-claude', 'prompts', 'casos']
    else coalesce((select array_agg(distinct c.producto order by c.producto)
                   from auth.users u join fx.compras c on c.email = lower(u.email)
                   where u.id = p_uid and u.email_confirmed_at is not null and c.estado = 'pagada'
                     and c.producto in ('ebook', 'curso-claude', 'prompts', 'casos')), array[]::text[]) end
$$;
alter function public.fx_materiales_con_acceso(uuid) set search_path = public, pg_temp;
revoke all on function public.fx_materiales_con_acceso(uuid) from public, anon, authenticated;
grant execute on function public.fx_materiales_con_acceso(uuid) to service_role;
