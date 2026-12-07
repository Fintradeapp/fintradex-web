-- =====================================================================
-- FintradeX · Funciones del servidor (motor financiero y comunidad)
-- Solo las puede ejecutar el servidor de la app (rol service_role).
-- Los precios los calcula el servidor y se pasan como parámetro
-- p_precios = {"SIM": {"bid": 1.0, "ask": 1.0, "cambio": 1.0}, ...}
-- (cambio = euros por unidad de la divisa del instrumento).
-- =====================================================================

-- ---------- utilidades internas ----------
create or replace function fx._err(p_codigo text, p_msg text) returns void language plpgsql as $$
begin raise exception using errcode = 'P0001', message = p_codigo || '|' || p_msg; end $$;

create or replace function fx._px(p jsonb, s text, campo text) returns numeric language plpgsql immutable as $$
declare v numeric;
begin
  v := (p -> s ->> campo)::numeric;
  if v is null or v <= 0 then perform fx._err('sin_precio', 'No hay precio disponible para ' || s || '.'); end if;
  return v;
end $$;

create or replace function fx._comision(p_importe numeric) returns numeric language sql stable as $$
  select round(greatest(a.comision_minima, abs(p_importe) * a.comision_pct), 2) from fx.ajustes a where id = 1
$$;

-- Estado de la cuenta con precios actuales
create or replace function fx._estado(p_uid uuid, p_precios jsonb) returns jsonb language plpgsql stable as $$
declare
  c fx.cuentas; r record;
  v_contado numeric := 0; v_coste numeric := 0; v_pnl_cfd numeric := 0; v_garantia numeric := 0;
begin
  select * into c from fx.cuentas where user_id = p_uid;
  if not found then perform fx._err('sin_cuenta', 'La cuenta no existe.'); end if;
  for r in select * from fx.posiciones where user_id = p_uid loop
    if r.producto = 'contado' then
      v_contado := v_contado + r.cantidad * fx._px(p_precios, r.simbolo, 'bid') * fx._px(p_precios, r.simbolo, 'cambio');
      v_coste := v_coste + r.cantidad * r.precio_medio * fx._px(p_precios, r.simbolo, 'cambio');
    else
      v_garantia := v_garantia + r.garantia;
      if r.lado = 'largo' then
        v_pnl_cfd := v_pnl_cfd + (fx._px(p_precios, r.simbolo, 'bid') - r.precio_medio) * r.cantidad * fx._px(p_precios, r.simbolo, 'cambio');
      else
        v_pnl_cfd := v_pnl_cfd + (r.precio_medio - fx._px(p_precios, r.simbolo, 'ask')) * r.cantidad * fx._px(p_precios, r.simbolo, 'cambio');
      end if;
    end if;
  end loop;
  return jsonb_build_object(
    'efectivo', round(c.efectivo, 2),
    'depositos', c.depositos,
    'comisiones', c.comisiones,
    'invertido', round(v_contado, 2),
    'coste_contado', round(v_coste, 2),
    'garantia', round(v_garantia, 2),
    'pnl_cfd', round(v_pnl_cfd, 2),
    'flotante', round(v_pnl_cfd + v_contado - v_coste, 2),
    'disponible', round(c.efectivo - v_garantia + least(v_pnl_cfd, 0), 2),
    'valor', round(c.efectivo + v_contado + v_pnl_cfd, 2),
    'rentabilidad', case when c.depositos > 0 then round((c.efectivo + v_contado + v_pnl_cfd - c.depositos) / c.depositos * 100, 2) else 0 end
  );
end $$;

-- Ejecuta una orden ya validada en su forma; devuelve la orden actualizada
create or replace function fx._ejecutar(p_orden_id bigint, p_precio numeric, p_cambio numeric, p_motivo text, p_precios jsonb)
returns jsonb language plpgsql as $$
declare
  o fx.ordenes; ins fx.instrumentos; aj fx.ajustes; pos fx.posiciones; est jsonb;
  v_lado_abrir text; v_lado_cerrar text; v_q numeric; v_qc numeric; v_qa numeric;
  v_imp numeric; v_com numeric; v_res numeric; v_gar numeric; v_disp numeric; v_libera numeric;
begin
  select * into o from fx.ordenes where id = p_orden_id for update;
  if o.estado <> 'pendiente' then return to_jsonb(o); end if;
  select * into ins from fx.instrumentos where simbolo = o.simbolo;
  select * into aj from fx.ajustes where id = 1;
  perform 1 from fx.cuentas where user_id = o.user_id for update;
  v_q := o.cantidad;

  if o.producto = 'contado' then
    if o.sentido = 'compra' then
      v_imp := v_q * p_precio * p_cambio; v_com := fx._comision(v_imp);
      est := fx._estado(o.user_id, p_precios);
      if (est->>'disponible')::numeric < v_imp + v_com then
        update fx.ordenes set estado = 'cancelada_capital', motivo = 'Capital disponible insuficiente.', revisada = now() where id = o.id;
        select * into o from fx.ordenes where id = p_orden_id; return to_jsonb(o);
      end if;
      select * into pos from fx.posiciones where user_id = o.user_id and simbolo = o.simbolo and producto = 'contado' and lado = 'largo' for update;
      if found then
        update fx.posiciones set precio_medio = (cantidad * precio_medio + v_q * p_precio) / (cantidad + v_q), cantidad = cantidad + v_q,
          stop_loss = coalesce(o.stop_loss, stop_loss), stop_profit = coalesce(o.stop_profit, stop_profit), revisada = now()
          where id = pos.id;
      else
        insert into fx.posiciones (user_id, simbolo, producto, lado, cantidad, precio_medio, stop_loss, stop_profit, nota)
          values (o.user_id, o.simbolo, 'contado', 'largo', v_q, p_precio, o.stop_loss, o.stop_profit, o.nota);
      end if;
      update fx.cuentas set efectivo = efectivo - v_imp - v_com, comisiones = comisiones + v_com where user_id = o.user_id;
      insert into fx.operaciones (user_id, orden_id, simbolo, producto, accion, sentido, cantidad, precio, cambio_eur, importe_eur, comision, motivo, nota)
        values (o.user_id, o.id, o.simbolo, 'contado', case when pos.id is null then 'abrir' else 'ampliar' end, 'compra', v_q, p_precio, p_cambio, round(v_imp,2), v_com, p_motivo, o.nota);
    else
      select * into pos from fx.posiciones where user_id = o.user_id and simbolo = o.simbolo and producto = 'contado' and lado = 'largo' for update;
      if not found or pos.cantidad < v_q then
        update fx.ordenes set estado = 'rechazada', motivo = 'No puedes vender más acciones de las que tienes.', revisada = now() where id = o.id;
        select * into o from fx.ordenes where id = p_orden_id; return to_jsonb(o);
      end if;
      v_imp := v_q * p_precio * p_cambio; v_com := fx._comision(v_imp);
      v_res := (p_precio - pos.precio_medio) * v_q * p_cambio;
      if pos.cantidad = v_q then delete from fx.posiciones where id = pos.id;
      else update fx.posiciones set cantidad = cantidad - v_q, revisada = now() where id = pos.id; end if;
      update fx.cuentas set efectivo = efectivo + v_imp - v_com, comisiones = comisiones + v_com where user_id = o.user_id;
      insert into fx.operaciones (user_id, orden_id, simbolo, producto, accion, sentido, cantidad, precio, cambio_eur, importe_eur, comision, resultado_eur, motivo, nota)
        values (o.user_id, o.id, o.simbolo, 'contado', case when pos.cantidad = v_q then 'cerrar' else 'reducir' end, 'venta', v_q, p_precio, p_cambio, round(v_imp,2), v_com, round(v_res,2), p_motivo, o.nota);
    end if;
  else
    -- CFD: una compra cierra primero un corto existente; una venta, un largo
    v_lado_abrir := case when o.sentido = 'compra' then 'largo' else 'corto' end;
    v_lado_cerrar := case when o.sentido = 'compra' then 'corto' else 'largo' end;
    select * into pos from fx.posiciones where user_id = o.user_id and simbolo = o.simbolo and producto = 'cfd' and lado = v_lado_cerrar for update;
    v_qc := case when found then least(pos.cantidad, v_q) else 0 end;
    v_qa := v_q - v_qc;
    if o.tipo = 'cierre' then
      v_qa := 0;
      if v_qc = 0 then
        update fx.ordenes set estado = 'rechazada', motivo = 'La posición ya estaba cerrada.', revisada = now() where id = o.id;
        select * into o from fx.ordenes where id = p_orden_id; return to_jsonb(o);
      end if;
    end if;
    -- comprobar capital para la parte que abre
    if v_qa > 0 then
      v_gar := v_qa * p_precio * p_cambio * ins.margen_pct;
      v_com := fx._comision(v_qa * p_precio * p_cambio);
      est := fx._estado(o.user_id, p_precios);
      v_disp := (est->>'disponible')::numeric;
      if v_qc > 0 then
        v_disp := v_disp + pos.garantia * v_qc / pos.cantidad
          + case when v_lado_cerrar = 'largo' then (p_precio - pos.precio_medio) else (pos.precio_medio - p_precio) end * v_qc * p_cambio;
      end if;
      if v_disp < v_gar + v_com then
        update fx.ordenes set estado = 'cancelada_capital', motivo = 'Capital disponible insuficiente para la garantía.', revisada = now() where id = o.id;
        select * into o from fx.ordenes where id = p_orden_id; return to_jsonb(o);
      end if;
    end if;
    if v_qc > 0 then
      v_res := case when v_lado_cerrar = 'largo' then (p_precio - pos.precio_medio) else (pos.precio_medio - p_precio) end * v_qc * p_cambio;
      v_libera := pos.garantia * v_qc / pos.cantidad;
      v_com := fx._comision(v_qc * p_precio * p_cambio);
      if pos.cantidad = v_qc then delete from fx.posiciones where id = pos.id;
      else update fx.posiciones set cantidad = cantidad - v_qc, garantia = garantia - v_libera, revisada = now() where id = pos.id; end if;
      update fx.cuentas set efectivo = efectivo + v_res - v_com, comisiones = comisiones + v_com where user_id = o.user_id;
      insert into fx.operaciones (user_id, orden_id, simbolo, producto, accion, sentido, cantidad, precio, cambio_eur, importe_eur, comision, resultado_eur, motivo, nota)
        values (o.user_id, o.id, o.simbolo, 'cfd', case when pos.cantidad = v_qc then 'cerrar' else 'reducir' end, o.sentido, v_qc, p_precio, p_cambio,
                round(v_qc * p_precio * p_cambio, 2), v_com, round(v_res, 2), p_motivo, o.nota);
    end if;
    if v_qa > 0 then
      v_gar := v_qa * p_precio * p_cambio * ins.margen_pct;
      v_com := fx._comision(v_qa * p_precio * p_cambio);
      select * into pos from fx.posiciones where user_id = o.user_id and simbolo = o.simbolo and producto = 'cfd' and lado = v_lado_abrir for update;
      if found then
        update fx.posiciones set precio_medio = (cantidad * precio_medio + v_qa * p_precio) / (cantidad + v_qa), cantidad = cantidad + v_qa,
          garantia = garantia + v_gar, stop_loss = coalesce(o.stop_loss, stop_loss), stop_profit = coalesce(o.stop_profit, stop_profit), revisada = now()
          where id = pos.id;
      else
        insert into fx.posiciones (user_id, simbolo, producto, lado, cantidad, precio_medio, garantia, stop_loss, stop_profit, nota)
          values (o.user_id, o.simbolo, 'cfd', v_lado_abrir, v_qa, p_precio, v_gar, o.stop_loss, o.stop_profit, o.nota);
      end if;
      update fx.cuentas set efectivo = efectivo - v_com, comisiones = comisiones + v_com where user_id = o.user_id;
      insert into fx.operaciones (user_id, orden_id, simbolo, producto, accion, sentido, cantidad, precio, cambio_eur, importe_eur, comision, motivo, nota)
        values (o.user_id, o.id, o.simbolo, 'cfd', case when pos.id is null then 'abrir' else 'ampliar' end, o.sentido, v_qa, p_precio, p_cambio,
                round(v_qa * p_precio * p_cambio, 2), v_com, p_motivo, o.nota);
    end if;
  end if;

  update fx.ordenes set estado = 'ejecutada', ejecutada = now(), revisada = now(), precio_ejecucion = p_precio where id = o.id;
  select * into o from fx.ordenes where id = p_orden_id;
  return to_jsonb(o);
end $$;

-- ---------- Alta de usuario ----------
create or replace function public.fx_iniciar(p_uid uuid, p_usuario text, p_nombre text, p_pais text, p_consentimientos jsonb)
returns jsonb language plpgsql as $$
declare aj fx.ajustes; c jsonb;
begin
  select * into aj from fx.ajustes where id = 1;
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
    insert into fx.cuentas (user_id, efectivo, depositos) values (p_uid, aj.capital_inicial, aj.capital_inicial);
    insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'inicial', aj.capital_inicial);
  end if;
  return (select to_jsonb(p) from fx.perfiles p where id = p_uid);
end $$;

create or replace function public.fx_usuario_libre(p_usuario text) returns boolean language sql stable as $$
  select not exists (select 1 from fx.perfiles where lower(usuario) = lower(p_usuario))
$$;

-- Datos que el servidor necesita para calcular precios y procesar al usuario
create or replace function public.fx_cartera(p_uid uuid) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'perfil', (select to_jsonb(p) from fx.perfiles p where id = p_uid),
    'cuenta', (select to_jsonb(c) from fx.cuentas c where user_id = p_uid),
    'posiciones', coalesce((select jsonb_agg(to_jsonb(x) order by x.abierta) from fx.posiciones x where user_id = p_uid), '[]'),
    'pendientes', coalesce((select jsonb_agg(to_jsonb(o) order by o.creada) from fx.ordenes o where user_id = p_uid and estado = 'pendiente'), '[]'),
    'seguimiento', coalesce((select jsonb_agg(simbolo order by creado) from fx.seguimiento where user_id = p_uid), '[]'),
    'no_leidas', (select count(*) from fx.notificaciones where user_id = p_uid and not leida),
    'retos_sin_balance', coalesce((select jsonb_agg(rp.reto_id) from fx.retos_participantes rp join fx.retos r on r.id = rp.reto_id
         where rp.user_id = p_uid and rp.activo and rp.balance_inicial is null and r.inicio <= now() and r.fin > now()), '[]')
  )
$$;

create or replace function public.fx_estado(p_uid uuid, p_precios jsonb) returns jsonb language sql stable as $$
  select fx._estado(p_uid, p_precios)
$$;

create or replace function public.fx_instrumentos() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(to_jsonb(i) order by i.mercado, i.simbolo), '[]') from fx.instrumentos i where activo
$$;

-- ---------- Órdenes ----------
create or replace function public.fx_orden(
  p_uid uuid, p_simbolo text, p_producto text, p_sentido text, p_cantidad numeric, p_tipo text,
  p_condicion text, p_precio_condicion numeric, p_precio_cancelar numeric, p_fecha_limite timestamptz,
  p_stop_loss numeric, p_stop_profit numeric, p_nota text,
  p_ejecutar_ya boolean, p_precio numeric, p_cambio numeric, p_precios jsonb
) returns jsonb language plpgsql as $$
declare ins fx.instrumentos; v_id bigint; v_ref numeric; v_lado text;
begin
  select * into ins from fx.instrumentos where simbolo = p_simbolo and activo;
  if not found then perform fx._err('instrumento', 'Instrumento desconocido.'); end if;
  if not exists (select 1 from fx.cuentas where user_id = p_uid) then perform fx._err('sin_cuenta', 'La cuenta no existe.'); end if;
  if p_producto not in ('contado','cfd') or p_sentido not in ('compra','venta') or p_tipo not in ('mercado','condicional') then
    perform fx._err('parametros', 'Parámetros de orden no válidos.');
  end if;
  if p_producto = 'contado' and not ins.permite_contado then perform fx._err('contado', 'Este instrumento solo se opera mediante CFD.'); end if;
  if p_producto = 'contado' and p_sentido = 'venta' and (p_stop_loss is not null or p_stop_profit is not null) then
    perform fx._err('stops', 'Los stops se fijan al comprar o sobre la posición abierta.');
  end if;
  if p_cantidad is null or p_cantidad <= 0 or p_cantidad > 1e9 then perform fx._err('cantidad', 'Indica una cantidad mayor que cero.'); end if;
  if ins.clase = 'accion' and p_cantidad <> trunc(p_cantidad) then perform fx._err('cantidad', 'Las acciones se compran en unidades enteras.'); end if;
  if p_tipo = 'condicional' then
    if p_condicion not in ('mayor','menor') or p_precio_condicion is null or p_precio_condicion <= 0 then
      perform fx._err('condicion', 'Indica la condición y el precio que debe alcanzar el valor.');
    end if;
    if p_precio_cancelar is not null and ((p_condicion = 'mayor' and p_precio_cancelar >= p_precio_condicion) or (p_condicion = 'menor' and p_precio_cancelar <= p_precio_condicion)) then
      perform fx._err('cancelar', 'El precio para cancelar debe estar en el lado contrario al de la condición.');
    end if;
    if p_fecha_limite is not null and p_fecha_limite <= now() then perform fx._err('fecha', 'La fecha límite debe ser futura.'); end if;
  end if;
  -- coherencia de stops respecto al precio de referencia
  v_ref := coalesce(case when p_tipo = 'condicional' then p_precio_condicion end, p_precio);
  v_lado := case when p_sentido = 'compra' then 'largo' else 'corto' end;
  if v_ref is not null then
    if p_stop_loss is not null and ((v_lado = 'largo' and p_stop_loss >= v_ref) or (v_lado = 'corto' and p_stop_loss <= v_ref)) then
      perform fx._err('stop_loss', 'El stop loss debe quedar por ' || case when v_lado = 'largo' then 'debajo' else 'encima' end || ' del precio de entrada.');
    end if;
    if p_stop_profit is not null and ((v_lado = 'largo' and p_stop_profit <= v_ref) or (v_lado = 'corto' and p_stop_profit >= v_ref)) then
      perform fx._err('stop_profit', 'El stop profit debe quedar por ' || case when v_lado = 'largo' then 'encima' else 'debajo' end || ' del precio de entrada.');
    end if;
  end if;
  insert into fx.ordenes (user_id, simbolo, producto, sentido, cantidad, tipo, condicion, precio_condicion, precio_cancelar, fecha_limite, stop_loss, stop_profit, nota)
    values (p_uid, p_simbolo, p_producto, p_sentido, p_cantidad, p_tipo,
            case when p_tipo = 'condicional' then p_condicion end, case when p_tipo = 'condicional' then p_precio_condicion end,
            case when p_tipo = 'condicional' then p_precio_cancelar end, case when p_tipo = 'condicional' then p_fecha_limite end,
            p_stop_loss, p_stop_profit, nullif(trim(p_nota), ''))
    returning id into v_id;
  if p_tipo = 'mercado' and p_ejecutar_ya then
    return fx._ejecutar(v_id, p_precio, p_cambio, 'mercado', p_precios);
  end if;
  return (select to_jsonb(o) from fx.ordenes o where id = v_id);
end $$;

-- Ejecutar una orden pendiente (la llama el proceso que vigila precios)
create or replace function public.fx_ejecutar(p_orden_id bigint, p_precio numeric, p_cambio numeric, p_motivo text, p_precios jsonb)
returns jsonb language sql as $$ select fx._ejecutar(p_orden_id, p_precio, p_cambio, p_motivo, p_precios) $$;

create or replace function public.fx_cancelar(p_uid uuid, p_orden_id bigint, p_estado text, p_motivo text) returns jsonb language plpgsql as $$
declare o fx.ordenes;
begin
  if p_estado not in ('cancelada_usuario','cancelada_condicion','caducada') then perform fx._err('estado', 'Estado no válido.'); end if;
  update fx.ordenes set estado = p_estado, motivo = p_motivo, revisada = now()
    where id = p_orden_id and (p_uid is null or user_id = p_uid) and estado = 'pendiente' returning * into o;
  if not found then perform fx._err('orden', 'La orden ya no está pendiente.'); end if;
  return to_jsonb(o);
end $$;

-- Cerrar (total o parcialmente) una posición a mercado
create or replace function public.fx_cerrar(p_uid uuid, p_posicion_id bigint, p_cantidad numeric, p_precio numeric, p_cambio numeric, p_motivo text, p_precios jsonb)
returns jsonb language plpgsql as $$
declare pos fx.posiciones; v_id bigint; v_q numeric;
begin
  select * into pos from fx.posiciones where id = p_posicion_id and (p_uid is null or user_id = p_uid);
  if not found then perform fx._err('posicion', 'La posición ya no existe.'); end if;
  v_q := coalesce(p_cantidad, pos.cantidad);
  if v_q <= 0 or v_q > pos.cantidad then perform fx._err('cantidad', 'Cantidad a cerrar no válida.'); end if;
  insert into fx.ordenes (user_id, simbolo, producto, sentido, cantidad, tipo, posicion_id)
    values (pos.user_id, pos.simbolo, pos.producto, case when pos.lado = 'largo' then 'venta' else 'compra' end, v_q, 'cierre', pos.id)
    returning id into v_id;
  if p_precio is null then
    return (select to_jsonb(o) from fx.ordenes o where id = v_id);  -- mercado cerrado: queda en cola
  end if;
  return fx._ejecutar(v_id, p_precio, p_cambio, coalesce(p_motivo, 'manual'), p_precios);
end $$;

create or replace function public.fx_stops(p_uid uuid, p_posicion_id bigint, p_stop_loss numeric, p_stop_profit numeric, p_precio numeric)
returns jsonb language plpgsql as $$
declare pos fx.posiciones;
begin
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

-- Marcar como revisadas (el vigilante ya comprobó hasta p_hasta)
create or replace function public.fx_revisado(p_ordenes bigint[], p_posiciones bigint[], p_hasta timestamptz) returns void language sql as $$
  update fx.ordenes set revisada = p_hasta where id = any(p_ordenes) and estado = 'pendiente' and revisada < p_hasta;
  update fx.posiciones set revisada = p_hasta where id = any(p_posiciones) and revisada < p_hasta;
$$;

-- Pendientes de todos los usuarios (para el proceso programado)
create or replace function public.fx_vigilancia() returns jsonb language sql stable as $$
  select jsonb_build_object(
    'ordenes', coalesce((select jsonb_agg(to_jsonb(o)) from fx.ordenes o where estado = 'pendiente'), '[]'),
    'posiciones', coalesce((select jsonb_agg(to_jsonb(p)) from fx.posiciones p where stop_loss is not null or stop_profit is not null or producto = 'cfd'), '[]'),
    'usuarios_cfd', coalesce((select jsonb_agg(distinct user_id) from fx.posiciones where producto = 'cfd'), '[]')
  )
$$;

-- Cierre forzoso si el patrimonio cae por debajo del % de la garantía (ESMA: 50 %)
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
    insert into fx.notificaciones (user_id, texto, enlace) values (p_uid, 'Cierre forzoso de ' || pos.simbolo || ': la garantía no cubría las pérdidas.', '/simulador/historial');
    n := n + 1;
    exit when n > 50;
  end loop;
  return n;
end $$;

-- ---------- Capital ----------
create or replace function public.fx_anadir_capital(p_uid uuid, p_importe numeric) returns jsonb language plpgsql as $$
declare aj fx.ajustes; c fx.cuentas;
begin
  select * into aj from fx.ajustes where id = 1;
  if p_importe is null or p_importe <= 0 then perform fx._err('importe', 'Es necesario indicar el dinero que se quiere añadir a la cuenta.'); end if;
  select * into c from fx.cuentas where user_id = p_uid for update;
  if c.depositos + p_importe > aj.capital_max then perform fx._err('importe', 'Se supera el capital virtual máximo permitido.'); end if;
  update fx.cuentas set efectivo = efectivo + p_importe, depositos = depositos + p_importe where user_id = p_uid returning * into c;
  insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'deposito', p_importe);
  return to_jsonb(c);
end $$;

create or replace function public.fx_resetear(p_uid uuid) returns jsonb language plpgsql as $$
declare aj fx.ajustes;
begin
  select * into aj from fx.ajustes where id = 1;
  delete from fx.posiciones where user_id = p_uid;
  update fx.ordenes set estado = 'cancelada_usuario', motivo = 'Cuenta reseteada.' where user_id = p_uid and estado = 'pendiente';
  delete from fx.operaciones where user_id = p_uid;
  delete from fx.valoraciones where user_id = p_uid;
  delete from fx.movimientos where user_id = p_uid;
  -- sale de los retos empezados; de los no empezados no
  update fx.retos_participantes rp set activo = false from fx.retos r where r.id = rp.reto_id and rp.user_id = p_uid and r.inicio <= now();
  update fx.cuentas set efectivo = aj.capital_inicial, depositos = aj.capital_inicial, comisiones = 0, reseteada = now() where user_id = p_uid;
  insert into fx.movimientos (user_id, tipo, importe) values (p_uid, 'reset', aj.capital_inicial);
  return (select to_jsonb(c) from fx.cuentas c where user_id = p_uid);
end $$;

-- ---------- Historial y evolución ----------
create or replace function public.fx_historial(p_uid uuid, p_limite int, p_desde int) returns jsonb language sql stable as $$
  select jsonb_build_object(
    'operaciones', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from fx.operaciones where user_id = p_uid order by fecha desc, id desc limit p_limite offset p_desde) x), '[]'),
    'ordenes', coalesce((select jsonb_agg(to_jsonb(x)) from (select * from fx.ordenes where user_id = p_uid order by creada desc, id desc limit p_limite offset p_desde) x), '[]'),
    'movimientos', coalesce((select jsonb_agg(to_jsonb(m) order by m.fecha desc) from fx.movimientos m where user_id = p_uid), '[]'),
    'total_operaciones', (select count(*) from fx.operaciones where user_id = p_uid)
  )
$$;

create or replace function public.fx_valoracion(p_uid uuid, p_valor numeric, p_min_minutos int) returns void language plpgsql as $$
declare c fx.cuentas;
begin
  if exists (select 1 from fx.valoraciones where user_id = p_uid and fecha > now() - make_interval(mins => p_min_minutos)) then return; end if;
  select * into c from fx.cuentas where user_id = p_uid;
  if found then insert into fx.valoraciones (user_id, valor, depositos, comisiones) values (p_uid, p_valor, c.depositos, c.comisiones); end if;
end $$;

create or replace function public.fx_evolucion(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('t', extract(epoch from fecha)::bigint, 'valor', valor, 'depositos', depositos) order by fecha), '[]')
  from fx.valoraciones where user_id = p_uid
$$;

-- ---------- Ranking general ----------
create or replace function public.fx_ranking(p_limite int) returns jsonb language sql stable as $$
  with ult as (
    select distinct on (v.user_id) v.user_id, v.valor, v.depositos, v.fecha from fx.valoraciones v order by v.user_id, v.fecha desc
  )
  select coalesce(jsonb_agg(x order by (x->>'rentabilidad')::numeric desc), '[]') from (
    select jsonb_build_object('usuario', p.usuario, 'pais', p.pais, 'valor', round(u.valor, 2),
      'rentabilidad', round((u.valor - u.depositos) / nullif(u.depositos, 0) * 100, 2), 'fecha', u.fecha) x
    from ult u join fx.perfiles p on p.id = u.user_id
    order by (u.valor - u.depositos) / nullif(u.depositos, 0) desc nulls last limit p_limite
  ) s
$$;

-- ---------- Retos ----------
create or replace function public.fx_crear_reto(p_uid uuid, p_nombre text, p_inicio timestamptz, p_fin timestamptz) returns jsonb language plpgsql as $$
declare r fx.retos; v_cod text;
begin
  if p_nombre is null or char_length(trim(p_nombre)) < 3 or char_length(p_nombre) > 64 or p_nombre ~ '[<>*"]' then
    perform fx._err('nombre', 'Ponle al reto un nombre de 3 a 64 caracteres, sin comillas, asteriscos ni HTML.');
  end if;
  if p_inicio < now() then perform fx._err('fecha', 'El reto debe empezar en el futuro.'); end if;
  if p_fin <= p_inicio then perform fx._err('fecha', 'La fecha final debe ser posterior a la inicial.'); end if;
  if p_fin > p_inicio + interval '366 days' then perform fx._err('fecha', 'Un reto puede durar como máximo un año.'); end if;
  v_cod := substr(md5(random()::text || clock_timestamp()::text), 1, 10);
  insert into fx.retos (nombre, creador, inicio, fin, codigo) values (trim(p_nombre), p_uid, p_inicio, p_fin, v_cod) returning * into r;
  insert into fx.retos_participantes (reto_id, user_id) values (r.id, p_uid);
  return to_jsonb(r);
end $$;

create or replace function public.fx_unirse_reto(p_uid uuid, p_codigo text, p_valor numeric) returns jsonb language plpgsql as $$
declare r fx.retos; c fx.cuentas; o uuid;
begin
  select * into r from fx.retos where codigo = p_codigo;
  if not found then perform fx._err('reto', 'El reto no existe.'); end if;
  if r.fin <= now() then perform fx._err('reto', 'El reto ya ha concluido.'); end if;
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
  -- quien compite pasa a ser contacto
  for o in select user_id from fx.retos_participantes where reto_id = r.id and user_id <> p_uid loop
    insert into fx.contactos (user_id, contacto_id) values (p_uid, o), (o, p_uid) on conflict do nothing;
  end loop;
  insert into fx.notificaciones (user_id, texto, enlace)
    select r.creador, (select usuario from fx.perfiles where id = p_uid) || ' se ha unido a tu reto «' || r.nombre || '».', '/retos/' || r.codigo
    where r.creador <> p_uid;
  return to_jsonb(r);
end $$;

create or replace function public.fx_fijar_balance(p_uid uuid, p_valor numeric) returns void language sql as $$
  update fx.retos_participantes rp set balance_inicial = p_valor,
    depositos_inicio = (select depositos from fx.cuentas where user_id = p_uid),
    comisiones_inicio = (select comisiones from fx.cuentas where user_id = p_uid)
  from fx.retos r where r.id = rp.reto_id and rp.user_id = p_uid and rp.activo and rp.balance_inicial is null and r.inicio <= now();
$$;

create or replace function public.fx_salir_reto(p_uid uuid, p_reto_id bigint) returns void language plpgsql as $$
begin
  update fx.retos_participantes set activo = false where reto_id = p_reto_id and user_id = p_uid;
  if not found then perform fx._err('reto', 'No participas en ese reto.'); end if;
end $$;

create or replace function public.fx_mis_retos(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'nombre', r.nombre, 'inicio', r.inicio, 'fin', r.fin, 'codigo', r.codigo,
    'creador', (select usuario from fx.perfiles where id = r.creador),
    'participantes', (select count(*) from fx.retos_participantes x where x.reto_id = r.id and x.activo)) order by r.fin desc), '[]')
  from fx.retos r join fx.retos_participantes rp on rp.reto_id = r.id where rp.user_id = p_uid and rp.activo
$$;

-- Datos para calcular el ranking de un reto (el servidor valora cada cartera con precios actuales)
create or replace function public.fx_reto(p_codigo text) returns jsonb language sql stable as $$
  select jsonb_build_object('reto', to_jsonb(r), 'creador', (select usuario from fx.perfiles where id = r.creador),
    'participantes', coalesce((select jsonb_agg(jsonb_build_object('user_id', rp.user_id, 'usuario', p.usuario, 'balance_inicial', rp.balance_inicial,
        'depositos_inicio', rp.depositos_inicio, 'comisiones_inicio', rp.comisiones_inicio, 'unido', rp.unido,
        'depositos', c.depositos, 'comisiones', c.comisiones,
        'valor_final', (select v.valor from fx.valoraciones v where v.user_id = rp.user_id and v.fecha <= r.fin order by v.fecha desc limit 1),
        'posiciones', coalesce((select jsonb_agg(to_jsonb(x)) from fx.posiciones x where x.user_id = rp.user_id), '[]'),
        'efectivo', c.efectivo))
      from fx.retos_participantes rp join fx.perfiles p on p.id = rp.user_id join fx.cuentas c on c.user_id = rp.user_id
      where rp.reto_id = r.id and rp.activo), '[]'))
  from fx.retos r where r.codigo = p_codigo
$$;

-- ---------- Contactos ----------
create or replace function public.fx_contactos(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('usuario', p.usuario, 'nombre', p.nombre, 'pais', p.pais, 'desde', c.creado) order by p.usuario), '[]')
  from fx.contactos c join fx.perfiles p on p.id = c.contacto_id where c.user_id = p_uid
$$;

create or replace function public.fx_anadir_contacto(p_uid uuid, p_usuario text) returns void language plpgsql as $$
declare o uuid;
begin
  select id into o from fx.perfiles where lower(usuario) = lower(p_usuario);
  if o is null then perform fx._err('usuario', 'No existe ningún inversor con ese usuario.'); end if;
  if o = p_uid then perform fx._err('usuario', 'No puedes añadirte a ti mismo.'); end if;
  insert into fx.contactos (user_id, contacto_id) values (p_uid, o), (o, p_uid) on conflict do nothing;
  insert into fx.notificaciones (user_id, texto, enlace)
    values (o, (select usuario from fx.perfiles where id = p_uid) || ' te ha añadido como contacto.', '/inversor/' || (select usuario from fx.perfiles where id = p_uid));
end $$;

create or replace function public.fx_quitar_contacto(p_uid uuid, p_usuario text) returns void language sql as $$
  delete from fx.contactos where (user_id = p_uid and contacto_id = (select id from fx.perfiles where lower(usuario) = lower(p_usuario)))
     or (contacto_id = p_uid and user_id = (select id from fx.perfiles where lower(usuario) = lower(p_usuario)));
$$;

-- ---------- Visibilidad de operaciones (privacidad + retraso) ----------
create or replace function fx._visible(p_autor uuid, p_lector uuid, p_fecha timestamptz) returns boolean language sql stable as $$
  select p_autor = p_lector or exists (
    select 1 from fx.perfiles p where p.id = p_autor
      and p_fecha <= now() - make_interval(hours => p.retraso_horas)
      and (p.privacidad_ops = 'todos'
           or (p.privacidad_ops = 'contactos' and p_lector is not null and exists (select 1 from fx.contactos c where c.user_id = p_autor and c.contacto_id = p_lector))))
$$;

-- Tu Rincón: tus operaciones y las de tus contactos
create or replace function public.fx_muro(p_uid uuid, p_limite int) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select jsonb_build_object('id', o.id, 'usuario', p.usuario, 'simbolo', o.simbolo, 'producto', o.producto, 'accion', o.accion, 'sentido', o.sentido,
      'cantidad', o.cantidad, 'precio', o.precio, 'resultado_eur', o.resultado_eur, 'motivo', o.motivo, 'fecha', o.fecha, 'propia', o.user_id = p_uid) x
    from fx.operaciones o join fx.perfiles p on p.id = o.user_id
    where (o.user_id = p_uid or o.user_id in (select contacto_id from fx.contactos where user_id = p_uid))
      and fx._visible(o.user_id, p_uid, o.fecha)
    order by o.fecha desc limit p_limite
  ) s
$$;

create or replace function public.fx_inversores(p_busqueda text, p_limite int) returns jsonb language sql stable as $$
  with ult as (select distinct on (user_id) user_id, valor, depositos from fx.valoraciones order by user_id, fecha desc)
  select coalesce(jsonb_agg(jsonb_build_object('usuario', p.usuario, 'nombre', p.nombre, 'pais', p.pais, 'desde', p.creado,
     'rentabilidad', round((u.valor - u.depositos) / nullif(u.depositos, 0) * 100, 2)) order by p.usuario), '[]')
  from (select * from fx.perfiles where p_busqueda is null or usuario ilike '%' || p_busqueda || '%' or nombre ilike '%' || p_busqueda || '%'
        order by usuario limit p_limite) p left join ult u on u.user_id = p.id
$$;

create or replace function public.fx_perfil_publico(p_usuario text, p_lector uuid) returns jsonb language sql stable as $$
  with pf as (select * from fx.perfiles where lower(usuario) = lower(p_usuario))
  select case when not exists (select 1 from pf) then null else jsonb_build_object(
    'perfil', (select jsonb_build_object('usuario', usuario, 'nombre', nombre, 'pais', pais, 'bio', bio, 'avatar_url', avatar_url, 'desde', creado, 'privacidad_ops', privacidad_ops) from pf),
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

-- ---------- Foros por valor ----------
create or replace function public.fx_mensajes(p_simbolo text, p_limite int) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x), '[]') from (
    select jsonb_build_object('id', m.id, 'simbolo', m.simbolo, 'usuario', p.usuario, 'padre_id', m.padre_id, 'texto', m.texto,
      'creado', m.creado, 'editado', m.editado) x
    from fx.mensajes m join fx.perfiles p on p.id = m.user_id
    where (p_simbolo is null or m.simbolo = p_simbolo) and not m.oculto order by m.creado desc limit p_limite) s
$$;

create or replace function public.fx_publicar(p_uid uuid, p_simbolo text, p_texto text, p_padre bigint) returns jsonb language plpgsql as $$
declare m fx.mensajes;
begin
  if p_texto is null or char_length(trim(p_texto)) = 0 then perform fx._err('texto', 'Antes de enviar el mensaje tienes que haber escrito alguna cosa.'); end if;
  if char_length(p_texto) > 2000 then perform fx._err('texto', 'Por favor, haz tu mensaje más corto (máximo 2.000 caracteres).'); end if;
  if (select count(*) from fx.mensajes where user_id = p_uid and creado > now() - interval '1 minute') >= 5 then
    perform fx._err('ritmo', 'Has publicado muchos mensajes seguidos. Espera un minuto.');
  end if;
  insert into fx.mensajes (simbolo, user_id, padre_id, texto) values (p_simbolo, p_uid, p_padre, trim(p_texto)) returning * into m;
  return to_jsonb(m);
end $$;

create or replace function public.fx_editar_mensaje(p_uid uuid, p_id bigint, p_texto text) returns void language plpgsql as $$
begin
  if p_texto is null or char_length(trim(p_texto)) = 0 or char_length(p_texto) > 2000 then perform fx._err('texto', 'Texto no válido.'); end if;
  update fx.mensajes set texto = trim(p_texto), editado = now() where id = p_id and user_id = p_uid and not oculto;
  if not found then perform fx._err('mensaje', 'No puedes editar ese mensaje.'); end if;
end $$;

create or replace function public.fx_borrar_mensaje(p_uid uuid, p_id bigint) returns void language plpgsql as $$
begin
  delete from fx.mensajes where id = p_id and user_id = p_uid;
  if not found then perform fx._err('mensaje', 'No puedes borrar ese mensaje.'); end if;
end $$;

-- 3 denuncias de usuarios distintos ocultan el mensaje hasta revisión
create or replace function public.fx_denunciar(p_uid uuid, p_id bigint, p_motivo text) returns boolean language plpgsql as $$
begin
  insert into fx.denuncias (mensaje_id, user_id, motivo) values (p_id, p_uid, coalesce(nullif(p_motivo, ''), 'sin motivo')) on conflict do nothing;
  if (select count(*) from fx.denuncias where mensaje_id = p_id) >= 3 then
    update fx.mensajes set oculto = true where id = p_id; return true;
  end if;
  return false;
end $$;

-- ---------- Seguimiento, notificaciones, diario, perfil ----------
create or replace function public.fx_seguir(p_uid uuid, p_simbolo text, p_seguir boolean) returns void language plpgsql as $$
begin
  if p_seguir then
    if (select count(*) from fx.seguimiento where user_id = p_uid) >= 100 then perform fx._err('limite', 'Máximo 100 valores en seguimiento.'); end if;
    insert into fx.seguimiento (user_id, simbolo) values (p_uid, p_simbolo) on conflict do nothing;
  else delete from fx.seguimiento where user_id = p_uid and simbolo = p_simbolo; end if;
end $$;

create or replace function public.fx_notificaciones(p_uid uuid) returns jsonb language sql as $$
  with n as (select * from fx.notificaciones where user_id = p_uid order by creada desc limit 50)
  select coalesce(jsonb_agg(to_jsonb(n) order by n.creada desc), '[]') from n
$$;
create or replace function public.fx_leer_notificaciones(p_uid uuid) returns void language sql as $$
  update fx.notificaciones set leida = true where user_id = p_uid and not leida
$$;
create or replace function public.fx_notificar(p_uid uuid, p_texto text, p_enlace text) returns void language sql as $$
  insert into fx.notificaciones (user_id, texto, enlace) values (p_uid, p_texto, p_enlace)
$$;

create or replace function public.fx_diario(p_uid uuid) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(to_jsonb(d) order by d.creado desc), '[]') from fx.diario d where user_id = p_uid
$$;
create or replace function public.fx_diario_nuevo(p_uid uuid, p_texto text, p_emocion text, p_operacion bigint) returns jsonb language plpgsql as $$
declare d fx.diario;
begin
  if p_texto is null or char_length(trim(p_texto)) = 0 then perform fx._err('texto', 'Escribe algo en la entrada del diario.'); end if;
  if p_operacion is not null and not exists (select 1 from fx.operaciones where id = p_operacion and user_id = p_uid) then
    perform fx._err('operacion', 'Esa operación no es tuya.');
  end if;
  insert into fx.diario (user_id, texto, emocion, operacion_id) values (p_uid, trim(p_texto), nullif(p_emocion, ''), p_operacion) returning * into d;
  return to_jsonb(d);
end $$;
create or replace function public.fx_diario_borrar(p_uid uuid, p_id bigint) returns void language sql as $$
  delete from fx.diario where id = p_id and user_id = p_uid
$$;

create or replace function public.fx_actualizar_perfil(p_uid uuid, p jsonb) returns jsonb language plpgsql as $$
declare r fx.perfiles;
begin
  update fx.perfiles set
    nombre = case when p ? 'nombre' then nullif(trim(p->>'nombre'), '') else nombre end,
    pais = case when p ? 'pais' then nullif(p->>'pais', '') else pais end,
    bio = case when p ? 'bio' then nullif(trim(p->>'bio'), '') else bio end,
    privacidad_ops = coalesce(p->>'privacidad_ops', privacidad_ops),
    retraso_horas = coalesce((p->>'retraso_horas')::int, retraso_horas),
    emails_avisos = coalesce((p->>'emails_avisos')::boolean, emails_avisos)
  where id = p_uid returning * into r;
  if p ? 'comunicaciones' then
    insert into fx.consentimientos (user_id, tipo, version, aceptado) values (p_uid, 'comunicaciones', null, (p->>'comunicaciones')::boolean);
  end if;
  return to_jsonb(r);
end $$;

-- Derecho de acceso y portabilidad (RGPD arts. 15 y 20)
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
    'contactos', (select coalesce(jsonb_agg(p.usuario), '[]') from fx.contactos c join fx.perfiles p on p.id = c.contacto_id where c.user_id = p_uid),
    'seguimiento', (select coalesce(jsonb_agg(simbolo), '[]') from fx.seguimiento where user_id = p_uid),
    'mensajes', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.mensajes x where user_id = p_uid),
    'diario', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.diario x where user_id = p_uid),
    'notificaciones', (select coalesce(jsonb_agg(to_jsonb(x)), '[]') from fx.notificaciones x where user_id = p_uid)
  )
$$;

create or replace function public.fx_usuarios() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(id), '[]') from fx.perfiles
$$;

create or replace function public.fx_perfil_id(p_usuario text) returns jsonb language sql stable as $$
  select jsonb_build_object('id', id) from fx.perfiles where lower(usuario) = lower(p_usuario)
$$;

create or replace function public.fx_consentir(p_uid uuid, p_tipo text, p_version text, p_aceptado boolean) returns void language sql as $$
  insert into fx.consentimientos (user_id, tipo, version, aceptado) values (p_uid, p_tipo, p_version, p_aceptado)
$$;

-- ---------- Permisos: solo el servidor ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'public' and p.proname like 'fx\_%') or n.nspname = 'fx' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;
