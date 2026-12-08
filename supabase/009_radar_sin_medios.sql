-- FintradeX · 009: uso comercial. Se borran las noticias y el estado de los medios de comunicación,
-- que quedan desactivados hasta tener licencia (ver docs/RADAR.md). Solo quedan las fuentes oficiales.
delete from fx.radar_noticias where (datos->'fuente'->>'oficial') is distinct from 'true';
delete from fx.radar_fuentes where id ~ '^(cnbc_|mw_|bloomberg_|ft_|coindesk$|expansion_|cincodias$)';
