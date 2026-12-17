-- FintradeX · instalación completa para el SQL Editor de Supabase (ejecutar UNA vez en un proyecto nuevo).
-- Contiene, en orden: 001_esquema.sql, 002_funciones.sql, 003_instrumentos.sql, 004_mejoras.sql, 006_reales_y_carteras_reto.sql, 007_radar.sql y 012_capital_elegido.sql.
-- (005_cron_horario.sql es opcional y se ejecuta aparte.)

-- ===================== 001_esquema.sql =====================
-- =====================================================================
-- FintradeX · Esquema de base de datos (PostgreSQL / Supabase)
-- Pegar entero en Supabase → SQL Editor → Run. Se puede ejecutar varias veces.
-- Toda la lógica de dinero virtual se valida aquí, en el servidor.
-- Las tablas NO son accesibles desde el navegador: solo el servidor de la
-- app (con la clave secreta) las lee y escribe.
-- =====================================================================

create schema if not exists fx;

-- ---------- Configuración global ----------
create table if not exists fx.ajustes (
  id int primary key default 1 check (id = 1),
  capital_inicial numeric not null default 6000,
  capital_max numeric not null default 1000000,
  comision_pct numeric not null default 0.001,      -- 0,10 % por operación
  comision_minima numeric not null default 0,
  stop_out_pct numeric not null default 0.5,        -- cierre forzoso si patrimonio < 50 % de la garantía
  version_terminos text not null default '2026-12-06',
  version_privacidad text not null default '2026-12-06'
);
insert into fx.ajustes (id) values (1) on conflict do nothing;

-- ---------- Usuarios ----------
create table if not exists fx.perfiles (
  id uuid primary key references auth.users(id) on delete cascade,
  usuario text not null unique check (usuario ~ '^[A-Za-z0-9_]{5,64}$'),
  nombre text check (char_length(nombre) <= 64),
  pais text,
  bio text check (char_length(bio) <= 280),
  avatar_url text,
  privacidad_ops text not null default 'todos' check (privacidad_ops in ('todos','contactos','nadie')),
  retraso_horas int not null default 0 check (retraso_horas between 0 and 168),
  emails_avisos boolean not null default true,
  divisa text not null default 'EUR',
  creado timestamptz not null default now()
);
create unique index if not exists perfiles_usuario_ci on fx.perfiles (lower(usuario));

create table if not exists fx.consentimientos (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('terminos','privacidad','edad_14','comunicaciones','ia_avanzada')),
  version text,
  aceptado boolean not null,
  fecha timestamptz not null default now()
);

-- ---------- Instrumentos ----------
create table if not exists fx.instrumentos (
  simbolo text primary key,
  nombre text not null,
  mercado text not null,           -- 'España', 'EE. UU.', 'Divisas', 'Cripto'...
  clase text not null check (clase in ('accion','indice','divisa','materia','cripto')),
  divisa text not null,            -- divisa de cotización
  decimales int not null default 2,
  margen_pct numeric not null,     -- garantía exigida en CFD (límites ESMA para minoristas)
  permite_contado boolean not null default true,
  fuente text not null default 'simulado' check (fuente in ('simulado','binance','proveedor','bce','coingecko')),
  activo boolean not null default true
);

-- ---------- Cuenta virtual ----------
create table if not exists fx.cuentas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  efectivo numeric not null,
  depositos numeric not null,              -- capital inicial + añadidos
  comisiones numeric not null default 0,   -- comisiones pagadas acumuladas
  creada timestamptz not null default now(),
  reseteada timestamptz
);

create table if not exists fx.movimientos (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('inicial','deposito','reset')),
  importe numeric not null,
  fecha timestamptz not null default now()
);

create table if not exists fx.posiciones (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  simbolo text not null references fx.instrumentos(simbolo),
  producto text not null check (producto in ('contado','cfd')),
  lado text not null check (lado in ('largo','corto')),
  cantidad numeric not null check (cantidad > 0),
  precio_medio numeric not null,
  garantia numeric not null default 0,     -- en EUR, solo CFD
  stop_loss numeric,
  stop_profit numeric,
  abierta timestamptz not null default now(),
  revisada timestamptz not null default now(),
  nota text,
  unique (user_id, simbolo, producto, lado)
);

create table if not exists fx.ordenes (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  simbolo text not null references fx.instrumentos(simbolo),
  producto text not null check (producto in ('contado','cfd')),
  sentido text not null check (sentido in ('compra','venta')),
  cantidad numeric not null check (cantidad > 0),
  tipo text not null check (tipo in ('mercado','condicional','cierre')),
  condicion text check (condicion in ('mayor','menor')),
  precio_condicion numeric,
  precio_cancelar numeric,
  fecha_limite timestamptz,
  stop_loss numeric,
  stop_profit numeric,
  posicion_id bigint,
  nota text check (char_length(nota) <= 500),
  estado text not null default 'pendiente' check (estado in
    ('pendiente','ejecutada','cancelada_usuario','cancelada_capital','cancelada_condicion','caducada','rechazada')),
  motivo text,
  creada timestamptz not null default now(),
  revisada timestamptz not null default now(),
  ejecutada timestamptz,
  precio_ejecucion numeric
);
create index if not exists ordenes_pendientes on fx.ordenes (estado) where estado = 'pendiente';
create index if not exists ordenes_usuario on fx.ordenes (user_id, creada desc);

create table if not exists fx.operaciones (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  orden_id bigint,
  simbolo text not null,
  producto text not null,
  accion text not null check (accion in ('abrir','ampliar','reducir','cerrar')),
  sentido text not null check (sentido in ('compra','venta')),
  cantidad numeric not null,
  precio numeric not null,
  cambio_eur numeric not null,       -- EUR por unidad de la divisa del instrumento
  importe_eur numeric not null,
  comision numeric not null,
  resultado_eur numeric,             -- beneficio/pérdida realizado (al reducir o cerrar)
  motivo text not null,              -- 'mercado','condicional','stop_loss','stop_profit','stop_out','manual'
  nota text,
  fecha timestamptz not null default now()
);
create index if not exists operaciones_usuario on fx.operaciones (user_id, fecha desc);

create table if not exists fx.valoraciones (
  user_id uuid not null references auth.users(id) on delete cascade,
  fecha timestamptz not null default now(),
  valor numeric not null,
  depositos numeric not null,
  comisiones numeric not null,
  primary key (user_id, fecha)
);

-- ---------- Retos ----------
create table if not exists fx.retos (
  id bigserial primary key,
  nombre text not null check (char_length(nombre) between 3 and 64),
  creador uuid not null references auth.users(id) on delete cascade,
  inicio timestamptz not null,
  fin timestamptz not null check (fin > inicio),
  codigo text not null unique,
  creado timestamptz not null default now()
);
create table if not exists fx.retos_participantes (
  reto_id bigint not null references fx.retos(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  unido timestamptz not null default now(),
  balance_inicial numeric,          -- se fija al empezar el reto (o al unirse si ya empezó)
  depositos_inicio numeric,
  comisiones_inicio numeric,
  activo boolean not null default true,
  primary key (reto_id, user_id)
);

-- ---------- Comunidad ----------
create table if not exists fx.contactos (
  user_id uuid not null references auth.users(id) on delete cascade,
  contacto_id uuid not null references auth.users(id) on delete cascade,
  creado timestamptz not null default now(),
  primary key (user_id, contacto_id),
  check (user_id <> contacto_id)
);
create table if not exists fx.seguimiento (
  user_id uuid not null references auth.users(id) on delete cascade,
  simbolo text not null references fx.instrumentos(simbolo),
  creado timestamptz not null default now(),
  primary key (user_id, simbolo)
);
create table if not exists fx.mensajes (
  id bigserial primary key,
  simbolo text not null references fx.instrumentos(simbolo),
  user_id uuid not null references auth.users(id) on delete cascade,
  padre_id bigint references fx.mensajes(id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 2000),
  creado timestamptz not null default now(),
  editado timestamptz,
  oculto boolean not null default false
);
create index if not exists mensajes_simbolo on fx.mensajes (simbolo, creado desc);
create table if not exists fx.denuncias (
  mensaje_id bigint not null references fx.mensajes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  motivo text not null,
  fecha timestamptz not null default now(),
  primary key (mensaje_id, user_id)
);
create table if not exists fx.notificaciones (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  texto text not null,
  enlace text,
  leida boolean not null default false,
  creada timestamptz not null default now()
);
create table if not exists fx.diario (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  operacion_id bigint references fx.operaciones(id) on delete set null,
  texto text not null check (char_length(texto) <= 4000),
  emocion text,
  creado timestamptz not null default now()
);

-- ---------- Seguridad: nadie accede desde el navegador ----------
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'fx' loop
    execute format('alter table fx.%I enable row level security', t.tablename);
  end loop;
end $$;
revoke all on all tables in schema fx from anon, authenticated, public;
revoke all on schema fx from anon, authenticated, public;
grant usage on schema fx to service_role;
grant all on all tables in schema fx to service_role;
grant all on all sequences in schema fx to service_role;

-- ===================== 002_funciones.sql =====================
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

-- ===================== 003_instrumentos.sql =====================
-- FintradeX · Instrumentos (generado por scripts/generar-instrumentos.ts; no editar a mano)
insert into fx.instrumentos (simbolo, nombre, mercado, clase, divisa, decimales, margen_pct, permite_contado, fuente, activo) values
  ('ES35', 'Índice FX España 35', 'España', 'indice', 'EUR', 1, 0.05, false, 'simulado', true),
  ('IBX', 'Iberexa Energía', 'España', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('BMS', 'Banco Meseta', 'España', 'accion', 'EUR', 3, 0.2, true, 'simulado', true),
  ('TXA', 'Textil Alborán', 'España', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('CDU', 'Construcciones Duero', 'España', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('TLC', 'Telecom Cantábrico', 'España', 'accion', 'EUR', 3, 0.2, true, 'simulado', true),
  ('FGU', 'Farma Guadiana', 'España', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('HMA', 'Hoteles Mar Azul', 'España', 'accion', 'EUR', 3, 0.2, true, 'simulado', true),
  ('ACT', 'Aceros Tormes', 'España', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('DE40', 'Índice FX Alemania 40', 'Alemania', 'indice', 'EUR', 1, 0.05, false, 'simulado', true),
  ('NHL', 'Nordhafen Logistik', 'Alemania', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('KCH', 'Kessler Chemie', 'Alemania', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('ETS', 'Elbtal Software', 'Alemania', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('FR40', 'Índice FX Francia 40', 'Francia', 'indice', 'EUR', 1, 0.05, false, 'simulado', true),
  ('LOE', 'Loire Énergies', 'Francia', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('MLV', 'Maison Lavande', 'Francia', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('AGA', 'Aéro Garonne', 'Francia', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('BAR', 'Banca Arno', 'Italia', 'accion', 'EUR', 3, 0.2, true, 'simulado', true),
  ('MBR', 'Moda Brera', 'Italia', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('DCH', 'Delftse Chips', 'Holanda', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('PDB', 'Polderbank', 'Holanda', 'accion', 'EUR', 2, 0.2, true, 'simulado', true),
  ('TJE', 'Tejo Energia', 'Portugal', 'accion', 'EUR', 3, 0.2, true, 'simulado', true),
  ('BDO', 'Banco Douro', 'Portugal', 'accion', 'EUR', 3, 0.2, true, 'simulado', true),
  ('US500', 'Índice FX EE. UU. 500', 'EE. UU.', 'indice', 'USD', 1, 0.05, false, 'simulado', true),
  ('PCS', 'Pinecrest Software', 'EE. UU.', 'accion', 'USD', 2, 0.2, true, 'simulado', true),
  ('RWM', 'Redwood Motors', 'EE. UU.', 'accion', 'USD', 2, 0.2, true, 'simulado', true),
  ('HBC', 'Harborline Bancorp', 'EE. UU.', 'accion', 'USD', 2, 0.2, true, 'simulado', true),
  ('CPL', 'Copperline Mining', 'EE. UU.', 'accion', 'USD', 2, 0.2, true, 'simulado', true),
  ('BWP', 'Bluewave Pharma', 'EE. UU.', 'accion', 'USD', 2, 0.2, true, 'simulado', true),
  ('SMR', 'Summitway Retail', 'EE. UU.', 'accion', 'USD', 2, 0.2, true, 'simulado', true),
  ('GSM', 'Grupo Sierra Madre', 'México', 'accion', 'MXN', 2, 0.2, true, 'simulado', true),
  ('CPA', 'Cementos del Pacífico', 'México', 'accion', 'MXN', 2, 0.2, true, 'simulado', true),
  ('MSV', 'Mineração Serra Verde', 'Brasil', 'accion', 'BRL', 2, 0.2, true, 'simulado', true),
  ('BPS', 'Banco Paraná Sul', 'Brasil', 'accion', 'BRL', 2, 0.2, true, 'simulado', true),
  ('AGL', 'Agro Llanura', 'Argentina', 'accion', 'ARS', 2, 0.2, true, 'simulado', true),
  ('EPT', 'Energía Patagónica', 'Argentina', 'accion', 'ARS', 2, 0.2, true, 'simulado', true),
  ('OBR', 'Outback Resources', 'Australia', 'accion', 'AUD', 2, 0.2, true, 'simulado', true),
  ('CRB', 'Coralreef Bank', 'Australia', 'accion', 'AUD', 2, 0.2, true, 'simulado', true),
  ('EURUSD', 'Euro / Dólar estadounidense', 'Divisas', 'divisa', 'USD', 5, 0.0333, false, 'simulado', true),
  ('GBPUSD', 'Libra esterlina / Dólar', 'Divisas', 'divisa', 'USD', 5, 0.0333, false, 'simulado', true),
  ('USDJPY', 'Dólar / Yen japonés', 'Divisas', 'divisa', 'JPY', 3, 0.0333, false, 'simulado', true),
  ('EURGBP', 'Euro / Libra esterlina', 'Divisas', 'divisa', 'GBP', 5, 0.0333, false, 'simulado', true),
  ('AUDUSD', 'Dólar australiano / Dólar', 'Divisas', 'divisa', 'USD', 5, 0.05, false, 'simulado', true),
  ('USDMXN', 'Dólar / Peso mexicano', 'Divisas', 'divisa', 'MXN', 5, 0.05, false, 'simulado', true),
  ('USDBRL', 'Dólar / Real brasileño', 'Divisas', 'divisa', 'BRL', 5, 0.05, false, 'simulado', true),
  ('USDARS', 'Dólar / Peso argentino', 'Divisas', 'divisa', 'ARS', 3, 0.2, false, 'simulado', true),
  ('XAUUSD', 'Oro (onza)', 'Materias primas', 'materia', 'USD', 2, 0.05, false, 'simulado', true),
  ('XAGUSD', 'Plata (onza)', 'Materias primas', 'materia', 'USD', 3, 0.1, false, 'simulado', true),
  ('BRENT', 'Petróleo Brent (barril)', 'Materias primas', 'materia', 'USD', 2, 0.1, false, 'simulado', true),
  ('BTCUSD', 'Bitcoin', 'Criptomonedas', 'cripto', 'USD', 2, 0.5, true, 'simulado', true),
  ('ETHUSD', 'Ethereum', 'Criptomonedas', 'cripto', 'USD', 2, 0.5, true, 'simulado', true),
  ('SOLUSD', 'Solana', 'Criptomonedas', 'cripto', 'USD', 2, 0.5, true, 'simulado', true),
  ('BNBUSD', 'BNB', 'Criptomonedas', 'cripto', 'USD', 2, 0.5, true, 'simulado', true),
  ('XRPUSD', 'XRP', 'Criptomonedas', 'cripto', 'USD', 4, 0.5, true, 'simulado', true),
  ('EURUSD.BCE', 'Euro / Dólar estadounidense · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'USD', 4, 0.0333, false, 'bce', true),
  ('EURGBP.BCE', 'Euro / Libra esterlina · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'GBP', 4, 0.0333, false, 'bce', true),
  ('EURJPY.BCE', 'Euro / Yen japonés · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'JPY', 2, 0.0333, false, 'bce', true),
  ('EURCHF.BCE', 'Euro / Franco suizo · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'CHF', 4, 0.0333, false, 'bce', true),
  ('EURAUD.BCE', 'Euro / Dólar australiano · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'AUD', 4, 0.05, false, 'bce', true),
  ('EURMXN.BCE', 'Euro / Peso mexicano · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'MXN', 4, 0.05, false, 'bce', true),
  ('EURBRL.BCE', 'Euro / Real brasileño · cambio del BCE', 'Divisas (BCE, real)', 'divisa', 'BRL', 4, 0.05, false, 'bce', true)
on conflict (simbolo) do update set nombre = excluded.nombre, mercado = excluded.mercado, clase = excluded.clase, divisa = excluded.divisa,
  decimales = excluded.decimales, margen_pct = excluded.margen_pct, permite_contado = excluded.permite_contado, fuente = excluded.fuente, activo = true;
update fx.instrumentos set activo = false where simbolo not in ('ES35', 'IBX', 'BMS', 'TXA', 'CDU', 'TLC', 'FGU', 'HMA', 'ACT', 'DE40', 'NHL', 'KCH', 'ETS', 'FR40', 'LOE', 'MLV', 'AGA', 'BAR', 'MBR', 'DCH', 'PDB', 'TJE', 'BDO', 'US500', 'PCS', 'RWM', 'HBC', 'CPL', 'BWP', 'SMR', 'GSM', 'CPA', 'MSV', 'BPS', 'AGL', 'EPT', 'OBR', 'CRB', 'EURUSD', 'GBPUSD', 'USDJPY', 'EURGBP', 'AUDUSD', 'USDMXN', 'USDBRL', 'USDARS', 'XAUUSD', 'XAGUSD', 'BRENT', 'BTCUSD', 'ETHUSD', 'SOLUSD', 'BNBUSD', 'XRPUSD', 'EURUSD.BCE', 'EURGBP.BCE', 'EURJPY.BCE', 'EURCHF.BCE', 'EURAUD.BCE', 'EURMXN.BCE', 'EURBRL.BCE');

-- ===================== 004_mejoras.sql =====================
-- FintradeX · 004: mejoras según las buenas prácticas de Supabase/Postgres.
-- Se puede ejecutar varias veces sin problema.

-- 1) Índices en las claves foráneas por usuario (borrado en cascada y consultas por usuario rápidos).
create index if not exists consentimientos_user_id on fx.consentimientos (user_id);
create index if not exists movimientos_user_id on fx.movimientos (user_id);
create index if not exists retos_creador on fx.retos (creador);
create index if not exists retos_participantes_user_id on fx.retos_participantes (user_id);
create index if not exists contactos_contacto_id on fx.contactos (contacto_id);
create index if not exists mensajes_user_id on fx.mensajes (user_id);
create index if not exists mensajes_padre_id on fx.mensajes (padre_id) where padre_id is not null;
create index if not exists denuncias_user_id on fx.denuncias (user_id);
create index if not exists notificaciones_user_creada on fx.notificaciones (user_id, creada desc);
create index if not exists diario_user_id on fx.diario (user_id);
create index if not exists diario_operacion_id on fx.diario (operacion_id) where operacion_id is not null;
-- (posiciones/ordenes/seguimiento.simbolo apuntan a fx.instrumentos, una tabla de 54 filas que no se borra: no necesitan índice extra.)

-- 2) search_path fijo en todas las funciones fx_* y fx._* (aviso "function_search_path_mutable" del analizador de Supabase).
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as firma from pg_proc p
           where (p.pronamespace = 'public'::regnamespace and p.proname like 'fx\_%')
              or p.pronamespace = 'fx'::regnamespace loop
    execute format('alter function %s set search_path = public, pg_temp', f.firma);
  end loop;
end $$;

-- ===================== 006_reales_y_carteras_reto.sql =====================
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

-- ===================== 007_radar.sql =====================
-- =====================================================================
-- FintradeX · 007: Radar de noticias con historial.
-- Guarda cada noticia la primera vez que el servidor la lee en su fuente (hora de recepción real),
-- para no perderla si la fuente deja de responder y para no mostrar duplicados.
-- La hora de publicación es la que da la fuente y no se modifica nunca.
-- Se puede ejecutar varias veces.
-- =====================================================================

create table if not exists fx.radar_noticias (
  id text primary key,
  fuente text not null,
  publicada timestamptz not null,
  recibida timestamptz not null default now(),
  datos jsonb not null,
  -- traducción automática fiel al español: {titular, resumen}
  traduccion jsonb
);
create index if not exists radar_noticias_publicada on fx.radar_noticias (publicada desc);
create index if not exists radar_noticias_sin_traducir on fx.radar_noticias (publicada desc) where traduccion is null and (datos->>'idioma') = 'en';

create table if not exists fx.radar_fuentes (
  id text primary key,
  nombre text not null,
  consultada timestamptz not null,
  ok boolean not null,
  elementos int not null default 0,
  error text,
  ultimo_ok timestamptz
);

-- Guarda noticias y el estado de las fuentes consultadas.
-- Si una noticia ya existe, se actualiza su texto (la fuente puede corregirlo) pero se conservan
-- la hora de publicación original y la hora de recepción.
create or replace function public.fx_radar_guardar(p_noticias jsonb, p_estados jsonb) returns void language plpgsql as $$
begin
  insert into fx.radar_noticias (id, fuente, publicada, datos)
  select n->>'id', n->'fuente'->>'id', (n->>'fecha')::timestamptz, n - 'recibida' - 'traduccion' - 'tambien'
  from jsonb_array_elements(coalesce(p_noticias, '[]')) n
  where n->>'id' is not null and n->>'fecha' is not null
  on conflict (id) do update set
    datos = excluded.datos || jsonb_build_object('fecha', fx.radar_noticias.datos->'fecha', 'fechaOriginal', fx.radar_noticias.datos->'fechaOriginal'),
    traduccion = case when excluded.datos->>'titular' is distinct from fx.radar_noticias.datos->>'titular'
                        or excluded.datos->>'resumen' is distinct from fx.radar_noticias.datos->>'resumen'
                      then null else fx.radar_noticias.traduccion end;

  insert into fx.radar_fuentes (id, nombre, consultada, ok, elementos, error, ultimo_ok)
  select e->>'id', e->>'nombre', (e->>'consultada')::timestamptz, (e->>'ok')::boolean, coalesce((e->>'elementos')::int, 0), e->>'error',
         case when (e->>'ok')::boolean then (e->>'consultada')::timestamptz end
  from jsonb_array_elements(coalesce(p_estados, '[]')) e
  on conflict (id) do update set nombre = excluded.nombre, consultada = excluded.consultada, ok = excluded.ok, elementos = excluded.elementos,
    error = excluded.error, ultimo_ok = coalesce(excluded.ultimo_ok, fx.radar_fuentes.ultimo_ok);

  delete from fx.radar_noticias where publicada < now() - interval '45 days';
end $$;

create or replace function public.fx_radar_estados() returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'nombre', nombre, 'consultada', consultada, 'ok', ok, 'elementos', elementos,
    'error', error, 'ultimoOk', ultimo_ok)), '[]') from fx.radar_fuentes
$$;

-- Últimas noticias publicadas desde p_desde, de la más reciente a la más antigua.
create or replace function public.fx_radar_leer(p_desde timestamptz, p_limite int) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(x.d order by x.publicada desc), '[]') from (
    select publicada, datos || jsonb_build_object('recibida', recibida, 'traduccion', traduccion) d
    from fx.radar_noticias where publicada >= p_desde order by publicada desc limit least(greatest(p_limite, 1), 1000)
  ) x
$$;

-- Noticias en inglés de las últimas 48 horas todavía sin traducir.
create or replace function public.fx_radar_pendientes(p_limite int, p_fuentes text[]) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'titular', datos->>'titular', 'resumen', datos->>'resumen') order by publicada desc), '[]')
  from (select * from fx.radar_noticias where traduccion is null and (datos->>'idioma') = 'en' and fuente = any(coalesce(p_fuentes, '{}'))
        and publicada > now() - interval '48 hours'
        order by publicada desc limit least(greatest(p_limite, 1), 50)) x
$$;

create or replace function public.fx_radar_traducir(p_items jsonb) returns void language sql as $$
  update fx.radar_noticias r set traduccion = jsonb_build_object('titular', i->>'titular', 'resumen', coalesce(i->>'resumen', ''))
  from jsonb_array_elements(coalesce(p_items, '[]')) i
  where r.id = i->>'id' and coalesce(i->>'titular', '') <> ''
$$;

-- Seguridad: solo el servidor (clave secreta) accede.
alter table fx.radar_noticias enable row level security;
alter table fx.radar_fuentes enable row level security;
revoke all on fx.radar_noticias, fx.radar_fuentes from anon, authenticated, public;
grant all on fx.radar_noticias, fx.radar_fuentes to service_role;
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname like 'fx\_radar\_%' loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- ===================== 012_capital_elegido.sql =====================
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

-- ========== 014_materiales_privados.sql ==========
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
