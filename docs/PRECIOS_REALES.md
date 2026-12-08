# Precios reales y carteras de los retos

## Tres tipos de precio

Cada precio de la app lleva una etiqueta que indica su origen. **Las criptomonedas con precio real de CoinGecko se retiraron el 8/12/2026**: su plan gratuito no permite uso comercial (ver «Criptomonedas con precio real» más abajo).

| Etiqueta | Instrumentos | Fuente | Actualización |
|---|---|---|---|
| **Simulado** | Las empresas, índices, divisas y materias primas ficticias de siempre (54) | Motor propio de FintradeX | Continuo, en horario de cada mercado |
| **Real · cierre diario** | `EURUSD.BCE`, `EURGBP.BCE`, `EURJPY.BCE`, `EURCHF.BCE`, `EURAUD.BCE`, `EURMXN.BCE`, `EURBRL.BCE` | Tipos de cambio de referencia del Banco Central Europeo (`eurofxref-hist-90d.xml` y `eurofxref-hist.xml`) | Un dato por día hábil, hacia las 16:00 (hora de Fráncfort) |

La hora de cada dato se muestra en hora de Madrid. Los precios reales nunca se inventan: si la fuente no responde y no hay dato guardado, el instrumento aparece «sin precio» y no se puede operar con él.

### Cómo se ejecutan las órdenes con precio real

- **BCE**: como solo hay un dato al día, una orden a mercado queda **en cola** y se ejecuta con el **siguiente cambio publicado** por el BCE. Solo se permite operar como CFD.
- Se aplica una horquilla de compra/venta pequeña y la comisión habitual del simulador.

### Criptomonedas con precio real (retiradas)

Hasta el 8/12/2026 había 5 criptomonedas con precio real de CoinGecko (`BTCUSD.CG`, `ETHUSD.CG`, `SOLUSD.CG`, `XRPUSD.CG`, `BNBUSD.CG`). Se retiraron porque el plan gratuito (Demo) de CoinGecko **no incluye licencia comercial**; el uso comercial empieza en su plan Basic, de pago. `supabase/011_sin_coingecko.sql` las desactiva y borra los precios guardados. Las criptomonedas simuladas (`BTCUSD`, `ETHUSD`…) siguen disponibles.

Alternativa propuesta: el plan Basic gratuito de **CoinMarketCap**, que según su página de precios incluye uso comercial (un producto, hasta 100.000 usuarios). Hay que confirmarlo en sus condiciones comerciales y crear la clave (`CMC_API_KEY` en Vercel) antes de integrarlo.

### TradingView

La página **Mercado real** y la pestaña del Radar muestran paneles oficiales de TradingView (índices, divisas, materias primas y criptos, con retraso). Son **solo de consulta**: sus datos no se copian ni se usan en el simulador, y solo se cargan si el usuario los activa.

## Carteras de los retos

- Quien crea un reto elige el **capital inicial** (de 500 a 100.000) y la **moneda** (EUR o USD).
- Cada participante recibe al unirse una **cartera nueva solo para ese reto**, con ese capital. Su cuenta principal (6.000 € virtuales) no cambia.
- En el simulador, el selector «Cartera» permite pasar de la cuenta principal a la cartera de cada reto. En la cabecera aparece la etiqueta **RETO** mientras se está en una cartera de reto.
- Solo se puede operar en la cartera del reto **entre la hora de inicio y la de fin**. Después solo se puede consultar.
- En las carteras de los retos no se puede añadir capital ni reiniciar.
- Al terminar el reto, el valor final de cada cartera se fija con los precios de la hora de fin y el ranking ya no cambia.

## Base de datos

`supabase/006_reales_y_carteras_reto.sql` añade las tablas `fx.cache_externa` y `fx.precios_reales`, el capital y la moneda de los retos, las carteras de los retos y las funciones nuevas. Se ejecuta después de 001–004 y antes de volver a ejecutar `003_instrumentos.sql` (que añade los 12 instrumentos reales). `INSTALAR_TODO.sql` ya lo incluye todo para un proyecto nuevo.
