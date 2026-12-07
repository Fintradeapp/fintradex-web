-- =====================================================================
-- FintradeX · 006: precios reales (BCE y CoinGecko) y carteras propias por reto.
-- Se puede ejecutar varias veces sin problema. Ejecutar después de 001–005.
--
-- Cuentas: cada cuenta tiene un identificador (cuentas.user_id) y un propietario.
--  - La cuenta principal de cada usuario usa su propio id (user_id = propietario), como hasta ahora.
--  - Cada reto con capital propio crea una cuenta separada para cada participante, con un id nuevo,
--    el capital y la divisa (EUR o USD) que eligió el creador del reto.
-- Todas las funciones fx_* que reciben p_uid trabajan sobre la cuenta indicada. Los importes
-- «_eur» de las tablas están en la divisa de la cuenta (EUR o USD).
-- =====================================================================

-- ---------- Instrumentos con precio real ----------
alter table fx.instrumentos drop constraint if exists instrumentos_fuente_check;
alter table fx.instrumentos add constraint instrumentos_fuente_check check (fuente in ('simulado','binance','proveedor','bce','coingecko'));

-- Caché compartida de datos externos (para no superar los límites de las APIs gratuitas)
create table if not exists fx.cache_externa (
  clave text primary key,
  datos jsonb not null,
  actualizado timestamptz not null default now()
);
-- Precios reales observados (para vigilar órdenes condicionales y stops de instrumentos reales)
create table if not exists fx.precios_reales (
  simbolo text not null references fx.instrumentos(simbolo),
  t timestamptz not null,
  precio numeric not null check (precio > 0),
  primary key (simbolo, t)
);

-- ---------- Retos con capital propio ----------
alter table fx.retos add column if not exists capital numeric;
alter table fx.retos add column if not exists divisa text;
alter table fx.retos drop constraint if exists retos_capital_check;
alter table fx.retos add constraint retos_capital_check check (
  (capital is null and divisa is null) or (capital between 500 and 100000 and divisa in ('EUR','USD')));

-- ---------- Cuentas: divisa, propietario y reto ----------
alter table fx.cuentas add column if not exists divisa text not null default 'EUR';
alter table fx.cuentas add column if not exists propietario uuid;
alter table fx.cuentas add column if not exists reto_id bigint references fx.retos(id) on delete cascade;
update fx.cuentas set propietario = user_id where propietario is null;
-- La cuenta principal se crea sin indicar propietario (fx_iniciar): es el propio usuario.
create or replace function fx._propietario_por_defecto() returns trigger language plpgsql as $$
begin
  new.propietario := coalesce(new.propietario, new.user_id);
  return new;
end $$;
drop trigger if exists cuentas_propietario on fx.cuentas;
create trigger cuentas_propietario before insert on fx.cuentas for each row execute function fx._propietario_por_defecto();
alter table fx.cuentas alter column propietario set not null;
alter table fx.cuentas drop constraint if exists cuentas_divisa_check;
alter table fx.cuentas add constraint cuentas_divisa_check check (divisa in ('EUR','USD'));
alter table fx.cuentas drop constraint if exists cuentas_propietario_fkey;
alter table fx.cuentas add constraint cuentas_propietario_fkey foreign key (propietario) references auth.users(id) on delete cascade;
alter table fx.cuentas drop constraint if exists cuentas_principal_check;
alter table fx.cuentas add constraint cuentas_principal_check check ((reto_id is null) = (user_id = propietario));
-- El id de una cuenta de reto no es un usuario: se quita la referencia directa a auth.users.
alter table fx.cuentas drop constraint if exists cuentas_user_id_fkey;
create unique index if not exists cuentas_reto_propietario on fx.cuentas (reto_id, propietario) where reto_id is not null;
create index if not exists cuentas_propietario on fx.cuentas (propietario);

-- Los datos de la cartera cuelgan de la cuenta (y se borran con ella)
do $$
declare t text;
begin
  foreach t in array array['movimientos','posiciones','ordenes','operaciones','valoraciones'] loop
    execute format('alter table fx.%I drop constraint if exists %I', t, t || '_user_id_fkey');
    execute format('alter table fx.%I drop constraint if exists %I', t, t || '_cuenta_fkey');
    execute format('alter table fx.%I add constraint %I foreign key (user_id) references fx.cuentas(user_id) on delete cascade', t, t || '_cuenta_fkey');
  end loop;
end $$;

alter table fx.retos_participantes add column if not exists cuenta_id uuid references fx.cuentas(user_id) on delete set null;
-- Valor de la cartera del reto a la hora de fin (se fija una vez, con los precios de ese momento)
alter table fx.retos_participantes add column if not exists valor_final numeric;
create index if not exists retos_participantes_cuenta on fx.retos_participantes (cuenta_id) where cuenta_id is not null;
create index if not exists cuentas_reto on fx.cuentas (reto_id) where reto_id is not null;

-- ---------- Utilidades ----------
-- Persona a la que pertenece una cuenta (para notificaciones)
create or replace function fx._propietario(p_cuenta uuid) returns uuid language sql stable as $$
  select coalesce((select propietario from fx.cuentas where user_id = p_cuenta), p_cuenta)
$$;

-- Una cuenta de reto solo opera mientras el reto está en curso
create or replace function fx._operable(p_cuenta uuid) returns void language plpgsql as $$
declare r fx.retos;
begin
  select r2.* into r from fx.cuentas c join fx.retos r2 on r2.id = c.reto_id where c.user_id = p_cuenta;
  if not found then return; end if;
  if now() < r.inicio then perform fx._err('reto_no_empezado', 'El reto «' || r.nombre || '» aún no ha empezado: podrás operar en su cartera desde el ' || to_char(r.inicio at time zone 'Europe/Madrid', 'DD/MM/YYYY HH24:MI') || ' (hora de Madrid).'); end if;
  if now() >= r.fin then perform fx._err('reto_concluido', 'El reto «' || r.nombre || '» ya ha concluido: su cartera queda cerrada.'); end if;
end $$;

-- Las notificaciones de una cartera de reto llegan a su propietario
create or replace function public.fx_notificar(p_uid uuid, p_texto text, p_enlace text) returns void language sql as $$
  insert into fx.notificaciones (user_id, texto, enlace) values (fx._propietario(p_uid), p_texto, p_enlace)
$$;

-- ---------- Caché y precios reales ----------
create or replace function public.fx_cache_leer(p_clave text) returns jsonb language sql stable as $$
  select jsonb_build_object('datos', datos, 'actualizado', actualizado) from fx.cache_externa where clave = p_clave
$$;
create or replace function public.fx_cache_guardar(p_clave text, p_datos jsonb) returns void language sql as $$
  insert into fx.cache_externa (clave, datos, actualizado) values (p_clave, p_datos, now())
  on conflict (clave) do update set datos = excluded.datos, actualizado = excluded.actualizado
$$;
create or replace function public.fx_reales_guardar(p_muestras jsonb) returns void language sql as $$
  insert into fx.precios_reales (simbolo, t, precio)
  select m->>'simbolo', (m->>'t')::timestamptz, (m->>'precio')::numeric from jsonb_array_elements(coalesce(p_muestras, '[]')) m
  where exists (select 1 from fx.instrumentos i where i.simbolo = m->>'simbolo') and (m->>'precio')::numeric > 0
  on conflict do nothing;
  delete from fx.precios_reales where t < now() - interval '400 days';
$$;
create or replace function public.fx_reales(p_simbolo text, p_desde timestamptz, p_hasta timestamptz) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('t', t, 'precio', precio) order by t), '[]')
  from fx.precios_reales where simbolo = p_simbolo and t > p_desde and t <= p_hasta
$$;

-- ---------- Cuentas ----------
-- Comprueba que la cuenta es de la persona y devuelve sus datos
create or replace function public.fx_cuenta_de(p_uid uuid, p_cuenta uuid) returns jsonb language plpgsql stable as $$
declare c fx.cuentas;
begin
  select * into c from fx.cuentas where user_id = p_cuenta and propietario = p_uid;
  if not found then perform fx._err('cuenta', 'Esa cartera no existe o no es tuya.'); end if;
  return to_jsonb(c);
end $$;

create or replace function public.fx_cartera(p_uid uuid) returns jsonb language sql stable as $$
  with c as (select * from fx.cuentas where user_id = p_uid), pr as (select fx._propietario(p_uid) id)
  select jsonb_build_object(
    'perfil', (select to_jsonb(p) from fx.perfiles p, pr where p.id = pr.id),
    'cuenta', (select to_jsonb(c) from c),
    'reto', (select jsonb_build_object('id', r.id, 'nombre', r.nombre, 'codigo', r.codigo, 'inicio', r.inicio, 'fin', r.fin, 'capital', r.capital, 'divisa', r.divisa)
             from fx.retos r join c on c.reto_id = r.id),
    'posiciones', coalesce((select jsonb_agg(to_jsonb(x) order by x.abierta) from fx.posiciones x where user_id = p_uid), '[]'),
    'pendientes', coalesce((select jsonb_agg(to_jsonb(o) order by o.creada) from fx.ordenes o where user_id = p_uid and estado = 'pendiente'), '[]'),
    'seguimiento', coalesce((select jsonb_agg(simbolo order by creado) from fx.seguimiento, pr where user_id = pr.id), '[]'),
    'no_leidas', (select count(*) from fx.notificaciones, pr where user_id = pr.id and not leida),
    'retos_sin_balance', coalesce((select jsonb_agg(rp.reto_id) from fx.retos_participantes rp join fx.retos r on r.id = rp.reto_id
         where rp.user_id = p_uid and rp.activo and rp.balance_inicial is null and r.capital is null and r.inicio <= now() and r.fin > now()), '[]')
  )
$$;

-- Carteras de retos de una persona (para elegir en qué cartera operar)
create or replace function public.fx_carteras(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.user_id, 'divisa', c.divisa, 'reto', r.nombre, 'codigo', r.codigo,
      'inicio', r.inicio, 'fin', r.fin, 'capital', r.capital) order by r.fin desc), '[]')
  from fx.cuentas c join fx.retos r on r.id = c.reto_id
  join fx.retos_participantes rp on rp.reto_id = r.id and rp.user_id = p_uid and rp.activo
  where c.propietario = p_uid
$$;

-- ---------- Órdenes: solo en carteras operables ----------
create or replace function fx._antes_de_orden() returns trigger language plpgsql as $$
begin
  if new.estado = 'pendiente' and new.tipo <> 'cierre' then perform fx._operable(new.user_id); end if;
  return new;
end $$;
drop trigger if exists ordenes_operable on fx.ordenes;
create trigger ordenes_operable before insert on fx.ordenes for each row execute function fx._antes_de_orden();

create or replace function public.fx_stops(p_uid uuid, p_posicion_id bigint, p_stop_loss numeric, p_stop_profit numeric, p_precio numeric)
returns jsonb language plpgsql as $$
declare pos fx.posiciones;
begin
  perform fx._operable(p_uid);
  select * into pos from fx.posiciones where id = p_posicion_id and user_id = p_uid for update;
  if not found then perform fx._err('posicion', 'La posición ya no existe.'); end if;
  if p_stop_loss is not null and ((pos.lado = 'largo' and p_stop_loss >= p_precio) or (pos.lado = 'corto' and p_stop_loss <= p_precio)) then
    perform fx._err('stop_loss', 'El stop loss debe quedar por ' || case when pos.lado = 'largo' then 'debajo' else 'encima' end || ' del precio actual.');
  end if;
  if p_stop_profit is not null and ((pos.lado = 'largo' and p_stop_profit <= p_precio) or (pos.lado = 'corto' and p_stop_profit >= p_precio)) then
    perform fx._err('stop_profit', 'El stop profit debe quedar por ' || case when pos.lado = 'largo' then 'encima' else 'debajo' end || ' del precio actual.');
  end if;
  update fx.posiciones set stop_loss = p_stop_loss, stop_profit = p_stop_profit, revisada = now() where id = pos.id returning * into pos;
  return to_jsonb(pos);
end $$;

-- Cierre manual: también solo con el reto en curso (los stops y el cierre forzoso los lanza el sistema)
create or replace function public.fx_cerrar(p_uid uuid, p_posicion_id bigint, p_cantidad numeric, p_precio numeric, p_cambio numeric, p_motivo text, p_precios jsonb)
returns jsonb language plpgsql as $$
declare pos fx.posiciones; v_id bigint; v_q numeric;
begin
  select * into pos from fx.posiciones where id = p_posicion_id and (p_uid is null or user_id = p_uid);
  if not found then perform fx._err('posicion', 'La posición ya no existe.'); end if;
  if coalesce(p_motivo, 'manual') = 'manual' then perform fx._operable(pos.user_id); end if;
  v_q := coalesce(p_cantidad, pos.cantidad);
  if v_q <= 0 or v_q > pos.cantidad then perform fx._err('cantidad', 'Cantidad a cerrar no válida.'); end if;
  insert into fx.ordenes (user_id, simbolo, producto, sentido, cantidad, tipo, posicion_id)
    values (pos.user_id, pos.simbolo, pos.producto, case when pos.lado = 'largo' then 'venta' else 'compra' end, v_q, 'cierre', pos.id)
    returning id into v_id;
  if p_precio is null then
    return (select to_jsonb(o) from fx.ordenes o where id = v_id);  -- sin precio ahora: queda en cola
  end if;
  return fx._ejecutar(v_id, p_precio, p_cambio, coalesce(p_motivo, 'manual'), p_precios);
end $$;

-- Cierre forzoso: avisa al propietario de la cuenta
create or replace function public.fx_stop_out(p_uid uuid, p_precios jsonb) returns int language plpgsql as $$
declare est jsonb; aj fx.ajustes; pos fx.posiciones; n int := 0; v_px numeric;
begin
  select * into aj from fx.ajustes where id = 1;
  loop
    est := fx._estado(p_uid, p_precios);
    exit when (est->>'garantia')::numeric = 0
      or (est->>'efectivo')::numeric + (est->>'pnl_cfd')::numeric >= aj.stop_out_pct * (est->>'garantia')::numeric;
    select * into pos from fx.posiciones where user_id = p_uid and producto = 'cfd'
      order by case when lado = 'largo' then (fx._px(p_precios, simbolo, 'bid') - precio_medio) else (precio_medio - fx._px(p_precios, simbolo, 'ask')) end * cantidad * fx._px(p_precios, simbolo, 'cambio')
      limit 1;
    exit when not found;
    v_px := fx._px(p_precios, pos.simbolo, case when pos.lado = 'largo' then 'bid' else 'ask' end);
    perform public.fx_cerrar(p_uid, pos.id, null, v_px, fx._px(p_precios, pos.simbolo, 'cambio'), 'stop_out', p_precios);
    insert into fx.notificaciones (user_id, texto, enlace) values (fx._propietario(p_uid), 'Cierre forzoso de ' || pos.simbolo || ': la garantía no cubría las pérdidas.', '/simulador/historial');
    n := n + 1;
    exit when n > 50;
  end loop;
  return n;
end $$;

-- ---------- Capital y reseteo: solo en la cuenta principal ----------
create or replace function public.fx_anadir_capital(p_uid uuid, p_importe numeric) returns jsonb language plpgsql as $$
declare aj fx.ajustes; c fx.cuentas;
begin
  select * into aj from fx.ajustes where id = 1;
  if p_importe is null or p_importe <= 0 then perform fx._err('importe', 'Es necesario indicar el dinero que se quiere añadir a la cuenta.'); end if;
  select * into c from fx.cuentas where user_id = p_uid for update;
  if c.reto_id is not null then perform fx._err('reto', 'En la cartera de un reto no se puede añadir capital: todos compiten con el mismo.'); end if;
  if c.depositos + p_importe > aj.capital_max then perform fx._err('importe', 'Se supera el capital virtual máximo permitido.'); end if;
  update fx.cuentas set efectivo = efectivo + p_importe, depositos = depositos + p_importe where user_id = p_uid returning * into c;
  insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'deposito', p_importe);
  return to_jsonb(c);
end $$;

create or replace function public.fx_resetear(p_uid uuid) returns jsonb language plpgsql as $$
declare aj fx.ajustes;
begin
  select * into aj from fx.ajustes where id = 1;
  if exists (select 1 from fx.cuentas where user_id = p_uid and reto_id is not null) then
    perform fx._err('reto', 'La cartera de un reto no se puede resetear.');
  end if;
  delete from fx.posiciones where user_id = p_uid;
  update fx.ordenes set estado = 'cancelada_usuario', motivo = 'Cuenta reseteada.' where user_id = p_uid and estado = 'pendiente';
  delete from fx.operaciones where user_id = p_uid;
  delete from fx.valoraciones where user_id = p_uid;
  delete from fx.movimientos where user_id = p_uid;
  -- sale de los retos empezados que usan la cuenta principal (los retos con cartera propia no se ven afectados)
  update fx.retos_participantes rp set activo = false from fx.retos r
    where r.id = rp.reto_id and rp.user_id = p_uid and r.inicio <= now() and r.capital is null;
  update fx.cuentas set efectivo = aj.capital_inicial, depositos = aj.capital_inicial, comisiones = 0, reseteada = now() where user_id = p_uid;
  insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'reset', aj.capital_inicial);
  return (select to_jsonb(c) from fx.cuentas c where user_id = p_uid);
end $$;

-- ---------- Retos ----------
drop function if exists public.fx_crear_reto(uuid, text, timestamptz, timestamptz);
create or replace function public.fx_crear_reto(p_uid uuid, p_nombre text, p_inicio timestamptz, p_fin timestamptz, p_capital numeric, p_divisa text)
returns jsonb language plpgsql as $$
declare r fx.retos; v_cod text;
begin
  if p_nombre is null or char_length(trim(p_nombre)) < 3 or char_length(p_nombre) > 64 or p_nombre ~ '[<>*"]' then
    perform fx._err('nombre', 'Ponle al reto un nombre de 3 a 64 caracteres, sin comillas, asteriscos ni HTML.');
  end if;
  if p_inicio is null or p_fin is null then perform fx._err('fecha', 'Indica la fecha de inicio y la de fin.'); end if;
  if p_inicio < now() then perform fx._err('fecha', 'El reto debe empezar en el futuro.'); end if;
  if p_fin <= p_inicio then perform fx._err('fecha', 'La fecha final debe ser posterior a la inicial.'); end if;
  if p_fin > p_inicio + interval '366 days' then perform fx._err('fecha', 'Un reto puede durar como máximo un año.'); end if;
  if p_capital is null or p_capital < 500 or p_capital > 100000 then perform fx._err('capital', 'El capital inicial del reto debe estar entre 500 y 100.000.'); end if;
  if p_divisa not in ('EUR','USD') then perform fx._err('divisa', 'Elige la moneda del reto: euros (EUR) o dólares (USD).'); end if;
  v_cod := substr(md5(random()::text || clock_timestamp()::text), 1, 10);
  insert into fx.retos (nombre, creador, inicio, fin, codigo, capital, divisa)
    values (trim(p_nombre), p_uid, p_inicio, p_fin, v_cod, round(p_capital, 2), p_divisa) returning * into r;
  perform public.fx_unirse_reto(p_uid, v_cod, null);
  return to_jsonb(r);
end $$;

create or replace function public.fx_unirse_reto(p_uid uuid, p_codigo text, p_valor numeric) returns jsonb language plpgsql as $$
declare r fx.retos; c fx.cuentas; o uuid; v_cuenta uuid;
begin
  select * into r from fx.retos where codigo = p_codigo;
  if not found then perform fx._err('reto', 'El reto no existe.'); end if;
  if r.fin <= now() then perform fx._err('reto', 'El reto ya ha concluido.'); end if;
  if r.capital is not null then
    -- Reto con cartera propia: cada participante empieza con el mismo capital, en la divisa del reto
    select user_id into v_cuenta from fx.cuentas where reto_id = r.id and propietario = p_uid;
    if v_cuenta is null then
      v_cuenta := gen_random_uuid();
      insert into fx.cuentas (user_id, propietario, reto_id, divisa, efectivo, depositos) values (v_cuenta, p_uid, r.id, r.divisa, r.capital, r.capital);
      insert into fx.movimientos (user_id, tipo, importe) values (v_cuenta, 'inicial', r.capital);
    end if;
    insert into fx.retos_participantes (reto_id, user_id, cuenta_id, balance_inicial, depositos_inicio, comisiones_inicio)
      values (r.id, p_uid, v_cuenta, r.capital, r.capital, 0)
      on conflict (reto_id, user_id) do update set activo = true, cuenta_id = excluded.cuenta_id;
  else
    select * into c from fx.cuentas where user_id = p_uid;
    insert into fx.retos_participantes (reto_id, user_id, balance_inicial, depositos_inicio, comisiones_inicio)
      values (r.id, p_uid,
        case when r.inicio <= now() then p_valor end,
        case when r.inicio <= now() then c.depositos end,
        case when r.inicio <= now() then c.comisiones end)
      on conflict (reto_id, user_id) do update set activo = true,
        balance_inicial = coalesce(fx.retos_participantes.balance_inicial, excluded.balance_inicial),
        depositos_inicio = coalesce(fx.retos_participantes.depositos_inicio, excluded.depositos_inicio),
        comisiones_inicio = coalesce(fx.retos_participantes.comisiones_inicio, excluded.comisiones_inicio);
  end if;
  -- quien compite pasa a ser contacto
  for o in select user_id from fx.retos_participantes where reto_id = r.id and user_id <> p_uid loop
    insert into fx.contactos (user_id, contacto_id) values (p_uid, o), (o, p_uid) on conflict do nothing;
  end loop;
  insert into fx.notificaciones (user_id, texto, enlace)
    select r.creador, (select usuario from fx.perfiles where id = p_uid) || ' se ha unido a tu reto «' || r.nombre || '».', '/retos/' || r.codigo
    where r.creador <> p_uid;
  return to_jsonb(r);
end $$;

create or replace function public.fx_mis_retos(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'nombre', r.nombre, 'inicio', r.inicio, 'fin', r.fin, 'codigo', r.codigo,
    'capital', r.capital, 'divisa', r.divisa, 'cuenta_id', rp.cuenta_id,
    'creador', (select usuario from fx.perfiles where id = r.creador),
    'participantes', (select count(*) from fx.retos_participantes x where x.reto_id = r.id and x.activo)) order by r.fin desc), '[]')
  from fx.retos r join fx.retos_participantes rp on rp.reto_id = r.id where rp.user_id = p_uid and rp.activo
$$;

-- Datos para calcular el ranking de un reto (el servidor valora cada cartera con precios actuales)
create or replace function public.fx_reto(p_codigo text) returns jsonb language sql stable as $$
  select jsonb_build_object('reto', to_jsonb(r), 'creador', (select usuario from fx.perfiles where id = r.creador),
    'participantes', coalesce((select jsonb_agg(jsonb_build_object('user_id', rp.user_id, 'usuario', p.usuario, 'cuenta_id', rp.cuenta_id,
        'balance_inicial', rp.balance_inicial, 'depositos_inicio', rp.depositos_inicio, 'comisiones_inicio', rp.comisiones_inicio, 'unido', rp.unido,
        'depositos', c.depositos, 'comisiones', c.comisiones, 'divisa', c.divisa,
        'valor_final', coalesce(rp.valor_final, (select v.valor from fx.valoraciones v where v.user_id = c.user_id and v.fecha <= r.fin order by v.fecha desc limit 1)),
        'valor_fijado', rp.valor_final is not null,
        'posiciones', coalesce((select jsonb_agg(to_jsonb(x)) from fx.posiciones x where x.user_id = c.user_id), '[]'),
        'efectivo', c.efectivo))
      from fx.retos_participantes rp join fx.perfiles p on p.id = rp.user_id
      join fx.cuentas c on c.user_id = coalesce(rp.cuenta_id, rp.user_id)
      where rp.reto_id = r.id and rp.activo), '[]'))
  from fx.retos r where r.codigo = p_codigo
$$;

-- Fija el valor final de la cartera de un reto concluido (solo la primera vez)
create or replace function public.fx_fijar_final(p_cuenta uuid, p_valor numeric) returns void language sql as $$
  update fx.retos_participantes rp set valor_final = round(p_valor, 2)
  from fx.retos r where r.id = rp.reto_id and rp.cuenta_id = p_cuenta and rp.valor_final is null and r.fin <= now()
$$;

-- Cuentas que revisa el proceso programado: las principales y las de retos en curso
-- (o terminados hace menos de 2 días, para cerrar lo pendiente hasta la hora de fin).
create or replace function public.fx_usuarios() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(id), '[]') from (
    select id from fx.perfiles
    union all
    select c.user_id from fx.cuentas c join fx.retos r on r.id = c.reto_id
      where r.inicio <= now() and r.fin > now() - interval '2 days'
  ) x
$$;

-- Exportación de datos: incluye las carteras de los retos
create or replace function public.fx_exportar(p_uid uuid) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'generado', now(),
    'perfil', (select to_jsonb(p) from fx.perfiles p where id = p_uid),
    'consentimientos', (select coalesce(jsonb_agg(to_jsonb(c) order by c.fecha), '[]') from fx.consentimientos c where user_id = p_uid),
    'cuenta', (select to_jsonb(c) from fx.cuentas c where user_id = p_uid),
    'movimientos', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from fx.movimientos m where user_id = p_uid),
    'posiciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.posiciones x where user_id = p_uid),
    'ordenes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.ordenes x where user_id = p_uid),
    'operaciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.operaciones x where user_id = p_uid),
    'valoraciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.valoraciones x where user_id = p_uid),
    'retos', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.retos_participantes x where user_id = p_uid),
    'carteras_retos', (select coalesce(jsonb_agg(jsonb_build_object(
        'cuenta', to_jsonb(c),
        'movimientos', (select coalesce(jsonb_agg(to_jsonb(m)), '[]') from fx.movimientos m where m.user_id = c.user_id),
        'posiciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.posiciones x where x.user_id = c.user_id),
        'ordenes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.ordenes x where x.user_id = c.user_id),
        'operaciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.operaciones x where x.user_id = c.user_id),
        'valoraciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.valoraciones x where x.user_id = c.user_id))), '[]')
      from fx.cuentas c where c.propietario = p_uid and c.reto_id is not null),
    'contactos', (select coalesce(jsonb_agg(p.usuario), '[]') from fx.contactos c join fx.perfiles p on p.id = c.contacto_id where c.user_id = p_uid),
    'seguimiento', (select coalesce(jsonb_agg(simbolo), '[]') from fx.seguimiento where user_id = p_uid),
    'mensajes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.mensajes x where user_id = p_uid),
    'diario', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.diario x where user_id = p_uid),
    'notificaciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.notificaciones x where user_id = p_uid)
  )
$$;

-- ---------- Seguridad: RLS en las tablas nuevas, permisos solo para el servidor ----------
alter table fx.cache_externa enable row level security;
alter table fx.precios_reales enable row level security;
revoke all on all tables in schema fx from anon, authenticated, public;
grant all on all tables in schema fx to service_role;
grant all on all sequences in schema fx to service_role;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname like 'fx\_%') or n.nspname = 'fx' loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
