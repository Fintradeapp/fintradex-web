-- FintradeX · 018: compras del pack con Stripe (Managed Payments + Payment Links).
-- El webhook de Stripe (src/app/api/stripe/webhook) registra cada pago aquí. El acceso a los materiales
-- se da por el correo de la compra: vale para la cuenta de FintradeX con ese correo ya confirmado,
-- también si la cuenta se crea después de pagar. Un reembolso total retira el acceso.
create table if not exists fx.compras (
  sesion text primary key check (length(sesion) between 1 and 255),          -- id de la Checkout Session (cs_...)
  pago text check (pago is null or length(pago) between 1 and 255),          -- id del PaymentIntent (pi_...)
  email text not null check (email = lower(email) and length(email) between 3 and 320),
  enlace text check (enlace is null or length(enlace) between 1 and 255),    -- id del Payment Link (plink_...)
  importe bigint check (importe is null or importe >= 0),                     -- en céntimos, impuestos incluidos
  moneda text check (moneda is null or length(moneda) between 3 and 10),
  da_acceso boolean not null,                                                 -- el enlace es del pack completo
  modo text not null check (modo in ('real', 'prueba')),
  estado text not null default 'pagada' check (estado in ('pagada', 'reembolsada')),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists compras_email on fx.compras (email);
create index if not exists compras_pago on fx.compras (pago);
alter table fx.compras enable row level security;
revoke all on fx.compras from anon, authenticated, public;
grant all on fx.compras to service_role;

-- Idempotente: Stripe puede enviar el mismo evento más de una vez.
create or replace function public.fx_registrar_compra(p_sesion text, p_pago text, p_email text, p_enlace text,
  p_importe bigint, p_moneda text, p_da_acceso boolean, p_modo text) returns void language sql as $$
  insert into fx.compras (sesion, pago, email, enlace, importe, moneda, da_acceso, modo)
  values (p_sesion, p_pago, lower(trim(p_email)), p_enlace, p_importe, lower(p_moneda), p_da_acceso, p_modo)
  on conflict (sesion) do update set pago = coalesce(fx.compras.pago, excluded.pago), actualizado = now()
$$;
alter function public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text) set search_path = public, pg_temp;
revoke all on function public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text) from public, anon, authenticated;
grant execute on function public.fx_registrar_compra(text, text, text, text, bigint, text, boolean, text) to service_role;

-- Reembolso total: la compra deja de dar acceso. Devuelve cuántas compras tiene ese pago (ya reembolsadas
-- incluidas) o -1 si aún no está registrado: el webhook responde con error para que Stripe lo reintente
-- cuando llegue el aviso de la compra (los avisos pueden llegar desordenados).
create or replace function public.fx_reembolsar_compra(p_pago text) returns integer language plpgsql as $$
declare n integer;
begin
  update fx.compras set estado = 'reembolsada', actualizado = now() where pago = p_pago and estado = 'pagada';
  select count(*) into n from fx.compras where pago = p_pago;
  return case when n = 0 then -1 else n end;
end $$;
alter function public.fx_reembolsar_compra(text) set search_path = public, pg_temp;
revoke all on function public.fx_reembolsar_compra(text) from public, anon, authenticated;
grant execute on function public.fx_reembolsar_compra(text) to service_role;

-- Acceso: alta manual (015) o compra pagada del pack con el correo confirmado de la cuenta.
create or replace function public.fx_acceso_materiales(p_uid uuid) returns boolean language sql stable as $$
  select exists (select 1 from fx.acceso_materiales where uid = p_uid)
      or exists (select 1 from auth.users u join fx.compras c on c.email = lower(u.email)
                 where u.id = p_uid and u.email_confirmed_at is not null and c.estado = 'pagada' and c.da_acceso)
$$;
alter function public.fx_acceso_materiales(uuid) set search_path = public, pg_temp;
revoke all on function public.fx_acceso_materiales(uuid) from public, anon, authenticated;
grant execute on function public.fx_acceso_materiales(uuid) to service_role;
