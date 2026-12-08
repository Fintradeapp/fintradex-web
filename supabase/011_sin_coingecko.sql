-- FintradeX · 011: se retiran las criptomonedas con precio real de CoinGecko (su plan gratuito no permite uso comercial).
-- Antes de ejecutarlo, comprueba que no hay posiciones ni órdenes abiertas en símbolos *.CG: dejarían de tener precio.
update fx.instrumentos set activo = false where simbolo like '%.CG';
delete from fx.precios_reales where simbolo like '%.CG';
delete from fx.cache_externa where clave like 'cg:%';
