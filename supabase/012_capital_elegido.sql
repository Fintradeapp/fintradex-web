-- FintradeX · 012: cada usuario elige su capital virtual inicial (de 500 a 100.000) y su moneda (EUR o USD).
-- Sustituye los 6.000 € fijos. El capital elegido se guarda en la cuenta y se usa también al reiniciarla.
alter table fx.cuentas add column if not exists capital_inicial numeric;
alter table fx.cuentas drop constraint if exists cuentas_capital_inicial_check;
alter table fx.cuentas add constraint cuentas_capital_inicial_check check (capital_inicial is null or capital_inicial between 500 and 100000);

create or replace function fx._validar_capital(p_capital numeric, p_divisa text) returns void language plpgsql as $$
begin
  if p_capital is null or p_capital < 500 or p_capital > 100000 then
    perform fx._err('capital', 'El capital virtual inicial debe estar entre 500 y 100.000.');
  end if;
  if p_divisa is null or p_divisa not in ('EUR', 'USD') then
    perform fx._err('divisa', 'Elige la moneda de tu cuenta: euros (EUR) o dólares (USD).');
  end if;
end $$;

drop function if exists public.fx_iniciar(uuid, text, text, text, jsonb);
create or replace function public.fx_iniciar(p_uid uuid, p_usuario text, p_nombre text, p_pais text, p_consentimientos jsonb, p_capital numeric, p_divisa text)
returns jsonb language plpgsql as $$
declare c jsonb;
begin
  if not exists (select 1 from fx.perfiles where id = p_uid) then
    if exists (select 1 from fx.perfiles where lower(usuario) = lower(p_usuario)) then
      perform fx._err('usuario_ocupado', 'Ese nombre de usuario ya existe. Elige otro.');
    end if;
    if p_usuario !~ '^[A-Za-z0-9_]{5,64}$' then
      perform fx._err('usuario_invalido', 'El usuario debe tener entre 5 y 64 caracteres: letras, números y _.');
    end if;
    insert into fx.perfiles (id, usuario, nombre, pais) values (p_uid, p_usuario, nullif(p_nombre, ''), nullif(p_pais, ''));
    for c in select * from jsonb_array_elements(coalesce(p_consentimientos, '[]'::jsonb)) loop
      insert into fx.consentimientos (user_id, tipo, version, aceptado) values (p_uid, c->>'tipo', c->>'version', (c->>'aceptado')::boolean);
    end loop;
  end if;
  if not exists (select 1 from fx.cuentas where user_id = p_uid) then
    perform fx._validar_capital(p_capital, p_divisa); -- después del usuario: así se pide primero el usuario si falta
    insert into fx.cuentas (user_id, divisa, efectivo, depositos, capital_inicial) values (p_uid, p_divisa, p_capital, p_capital, p_capital);
    insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'inicial', p_capital);
  end if;
  return (select to_jsonb(p) from fx.perfiles p where id = p_uid);
end $$;

-- Reiniciar: con el capital y la moneda que se indiquen (o los que ya tenía la cuenta).
drop function if exists public.fx_resetear(uuid);
create or replace function public.fx_resetear(p_uid uuid, p_capital numeric, p_divisa text) returns jsonb language plpgsql as $$
declare aj fx.ajustes; k fx.cuentas; v_capital numeric; v_divisa text;
begin
  select * into aj from fx.ajustes where id = 1;
  select * into k from fx.cuentas where user_id = p_uid for update;
  if k.reto_id is not null then perform fx._err('reto', 'La cartera de un reto no se puede resetear.'); end if;
  v_capital := coalesce(p_capital, k.capital_inicial, aj.capital_inicial);
  v_divisa := coalesce(p_divisa, k.divisa, 'EUR');
  perform fx._validar_capital(v_capital, v_divisa);
  delete from fx.posiciones where user_id = p_uid;
  update fx.ordenes set estado = 'cancelada_usuario', motivo = 'Cuenta reseteada.' where user_id = p_uid and estado = 'pendiente';
  delete from fx.operaciones where user_id = p_uid;
  delete from fx.valoraciones where user_id = p_uid;
  delete from fx.movimientos where user_id = p_uid;
  -- sale de los retos empezados que usan la cuenta principal (los retos con cartera propia no se ven afectados)
  update fx.retos_participantes rp set activo = false from fx.retos r
    where r.id = rp.reto_id and rp.user_id = p_uid and r.inicio <= now() and r.capital is null;
  update fx.cuentas set divisa = v_divisa, efectivo = v_capital, depositos = v_capital, capital_inicial = v_capital, comisiones = 0, reseteada = now() where user_id = p_uid;
  insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'reset', v_capital);
  return (select to_jsonb(c) from fx.cuentas c where user_id = p_uid);
end $$;

-- Las cuentas pueden estar en EUR o USD: los listados públicos indican la moneda de cada importe.
create or replace function public.fx_ranking(p_limite int) returns jsonb language sql stable as $$
  with ult as (
    select distinct on (v.user_id) v.user_id, v.valor, v.depositos, v.fecha from fx.valoraciones v order by v.user_id, v.fecha desc
  )
  select coalesce(jsonb_agg(x order by (x->>'rentabilidad')::numeric desc), '[]') from (
    select jsonb_build_object('usuario', p.usuario, 'pais', p.pais, 'valor', round(u.valor, 2), 'divisa', k.divisa,
      'rentabilidad', round((u.valor - u.depositos) / nullif(u.depositos, 0) * 100, 2), 'fecha', u.fecha) x
    from ult u join fx.perfiles p on p.id = u.user_id join fx.cuentas k on k.user_id = u.user_id
    order by (u.valor - u.depositos) / nullif(u.depositos, 0) desc nulls last limit p_limite
  ) s
$$;

create or replace function public.fx_muro(p_uid uuid, p_limite int) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select jsonb_build_object('id', o.id, 'usuario', p.usuario, 'simbolo', o.simbolo, 'producto', o.producto, 'accion', o.accion, 'sentido', o.sentido,
      'cantidad', o.cantidad, 'precio', o.precio, 'resultado_eur', o.resultado_eur, 'divisa', k.divisa, 'motivo', o.motivo, 'fecha', o.fecha, 'propia', o.user_id = p_uid) x
    from fx.operaciones o join fx.perfiles p on p.id = o.user_id join fx.cuentas k on k.user_id = o.user_id
    where (o.user_id = p_uid or o.user_id in (select contacto_id from fx.contactos where user_id = p_uid))
      and fx._visible(o.user_id, p_uid, o.fecha)
    order by o.fecha desc limit p_limite
  ) s
$$;

create or replace function public.fx_perfil_publico(p_usuario text, p_lector uuid) returns jsonb language sql stable as $$
  with pf as (select * from fx.perfiles where lower(usuario) = lower(p_usuario))
  select case when not exists (select 1 from pf) then null else jsonb_build_object(
    'perfil', (select jsonb_build_object('usuario', usuario, 'nombre', nombre, 'pais', pais, 'bio', bio, 'avatar_url', avatar_url, 'desde', creado, 'privacidad_ops', privacidad_ops) from pf),
    'divisa', (select k.divisa from fx.cuentas k, pf where k.user_id = pf.id),
    'es_contacto', exists (select 1 from fx.contactos c, pf where c.user_id = pf.id and c.contacto_id = p_lector),
    'es_yo', (select id = p_lector from pf),
    'evolucion', (select coalesce(jsonb_agg(jsonb_build_object('t', extract(epoch from v.fecha)::bigint, 'valor', v.valor, 'depositos', v.depositos) order by v.fecha), '[]')
                  from fx.valoraciones v, pf where v.user_id = pf.id and fx._visible(pf.id, p_lector, v.fecha)),
    'operaciones', (select coalesce(jsonb_agg(x), '[]') from (
        select jsonb_build_object('simbolo', o.simbolo, 'producto', o.producto, 'accion', o.accion, 'sentido', o.sentido, 'cantidad', o.cantidad,
          'precio', o.precio, 'resultado_eur', o.resultado_eur, 'fecha', o.fecha) x
        from fx.operaciones o, pf where o.user_id = pf.id and fx._visible(pf.id, p_lector, o.fecha) order by o.fecha desc limit 50) s),
    'retos', (select count(*) from fx.retos_participantes rp, pf where rp.user_id = pf.id)
  ) end
$$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('fx_iniciar', 'fx_resetear', 'fx_ranking', 'fx_muro', 'fx_perfil_publico') loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
alter function fx._validar_capital(numeric, text) set search_path = public, pg_temp;
