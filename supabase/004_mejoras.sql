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
