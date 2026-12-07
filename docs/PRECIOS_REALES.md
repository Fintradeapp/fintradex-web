# Precios reales y carteras de los retos

## Tres tipos de precio

Cada precio de la app lleva una etiqueta que indica su origen:

| Etiqueta | Instrumentos | Fuente | Actualización |
|---|---|---|---|
| **Simulado** | Las empresas, índices, divisas y materias primas ficticias de siempre (54) | Motor propio de FintradeX | Continuo, en horario de cada mercado |
| **Real · cierre diario** | `EURUSD.BCE`, `EURGBP.BCE`, `EURJPY.BCE`, `EURCHF.BCE`, `EURAUD.BCE`, `EURMXN.BCE`, `EURBRL.BCE` | Tipos de cambio de referencia del Banco Central Europeo (`eurofxref-hist-90d.xml` y `eurofxref-hist.xml`) | Un dato por día hábil, hacia las 16:00 (hora de Fráncfort) |
| **Real · retrasado** | `BTCUSD.CG`, `ETHUSD.CG`, `SOLUSD.CG`, `XRPUSD.CG`, `BNBUSD.CG` | API de CoinGecko | Cada 5 minutos como máximo (caché compartida en la base de datos) |

La hora de cada dato se muestra en hora de Madrid. Los precios reales nunca se inventan: si la fuente no responde y no hay dato guardado, el instrumento aparece «sin precio» y no se puede operar con él.

### Cómo se ejecutan las órdenes con precio real

- **BCE**: como solo hay un dato al día, una orden a mercado queda **en cola** y se ejecuta con el **siguiente cambio publicado** por el BCE. Solo se permite operar como CFD.
- **CoinGecko**: la orden se ejecuta al último precio guardado (con unos minutos de retraso). Las órdenes condicionales y los stops se comprueban con las muestras guardadas.
- Se aplica una horquilla de compra/venta pequeña y la comisión habitual del simulador.

### Clave de CoinGecko (recomendada)

Sin clave, la API pública de CoinGecko tiene un límite muy bajo y comparte la IP con otros usuarios del alojamiento, así que a menudo responde «429» y las criptos se quedan sin precio. Para evitarlo:

1. Crear gratis una clave **Demo** en coingecko.com → Developer Dashboard.
2. Añadirla en Vercel → Settings → Environment Variables como `COINGECKO_API_KEY` (nunca en el código ni en el repositorio) y volver a desplegar.

El plan Demo exige mostrar la atribución «Datos de CoinGecko», que la app ya muestra junto a cada precio de CoinGecko. El histórico de velas está limitado a 365 días.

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
