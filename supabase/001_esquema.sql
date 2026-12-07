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
