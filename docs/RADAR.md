# FintradeX · Radar de noticias (Fase 7)

Propuesta y manual del Radar de noticias económicas y financieras de FintradeX. Versión mínima viable publicada el 7 de diciembre de 2026.

> **Qué es y qué no es.**
> - Muestra **noticias reales publicadas por organismos oficiales y medios financieros**, cada una con su enlace original.
> - **No inventa noticias** ni muestra noticias simuladas. Consulta los medios cada 2 minutos y las fuentes oficiales cada 10 (ver sección 0).
> - La importancia, los mercados afectados y los activos relacionados son una **estimación automática** por palabras clave.
> - Los escenarios son una **guía educativa genérica**: no predicen precios ni recomiendan operar.

---

## 0. Versión 2 (diciembre de 2026): rediseño y medios financieros

Lo que cambia respecto a la versión mínima (las secciones siguientes describen la primera versión):

- **Diseño** minimalista con la identidad de FintradeX (marino, blanco y oro): titular grande, mucho espacio en blanco, tarjetas limpias, una noticia destacada y filtros por categoría (**Todas, Última hora, Bolsa, Economía, Forex, Criptomonedas, Empresas, Materias primas, Bancos centrales, Tecnología**). Última hora = publicadas en las últimas 2 horas.
- **Fuentes**: solo organismos oficiales. Los canales de **CNBC, MarketWatch, Bloomberg, Financial Times, CoinDesk, Expansión y Cinco Días** están preparados pero desactivados hasta tener licencia (ver «Licencias»). **Reuters y Associated Press no ofrecen RSS público**: necesitan licencia (Reuters Connect, AP Media API).
- **Actualización automática**: el navegador pregunta cada minuto sin recargar la página. El servidor consulta cada medio como mucho cada 2 minutos y cada fuente oficial cada 10. Las noticias nuevas aparecen arriba con una animación suave. Indicador de conexión y hora de la última consulta.
- **Historial en la base de datos** (`supabase/007_radar.sql`): cada noticia se guarda la primera vez que se lee. Así hay **hora de publicación** (la de la fuente, que no se modifica) y **hora de recepción en Radar**, y si una fuente falla se siguen viendo sus últimas noticias con su fecha real.
- **Verificación**: solo se publica una noticia con titular, fecha válida (no futura) y enlace al dominio de la propia fuente. Los medios se muestran hasta 7 días; las fuentes oficiales, 30.
- **Duplicados**: el mismo enlace en dos canales se muestra una vez; si varias fuentes cuentan lo mismo (titulares muy parecidos, menos de 12 h de diferencia), se muestra la primera publicada con «También informan: …» y el enlace de cada una.
- **Medios de comunicación: solo titular, fuente, hora y enlace.** No se muestra su extracto, ni su imagen, ni una traducción, y el navegador no carga nada de sus servidores. Su descripción del RSS solo se usa internamente para asignar la categoría y no se guarda para mostrarla.
- **Fuentes oficiales**: además del titular, un extracto de como mucho 300 caracteres del resumen que publican; nunca el documento completo.
- **IA (opcional)**: si el servidor tiene `ANTHROPIC_API_KEY`, traduce al español **solo las noticias de fuentes oficiales** en inglés, con instrucciones de fidelidad, y descarta la traducción si las cifras no coinciden con el original. Siempre se puede ver el original. Los titulares de medios en inglés se muestran tal cual, con la marca «EN». La IA no crea noticias, ni resúmenes nuevos, ni imágenes.
- **Fuentes caídas**: se anotan en los registros del servidor (`[radar] la fuente … no está disponible`) y en la pestaña Fuentes, con la última vez que respondieron. Nunca se sustituyen por otro contenido.

### Licencias y uso de los canales RSS

Criterio aplicado (no es asesoramiento jurídico; confírmalo con un abogado de propiedad intelectual):

- **FintradeX tiene uso comercial**, así que **los medios de comunicación están desactivados** (`MEDIOS_SIN_LICENCIA` en `src/lib/radar/fuentes.ts`): ni se consultan ni se muestran, y sus noticias guardadas se borraron (`supabase/009_radar_sin_medios.sql`). Sus RSS no autorizan el uso comercial sin permiso, y el derecho de los editores de prensa (art. 15 de la Directiva (UE) 2019/790, incorporado en España en 2021) protege sus publicaciones.
- **Para activar un medio**: consigue antes su licencia o permiso por escrito (o contrata Reuters Connect, la AP Media API o una API de noticias con derechos de redistribución comercial) y pasa su entrada a `FUENTES_NOTICIAS`. Aun con medios activos, el código solo muestra su titular, fuente, hora y enlace, sin extracto, imagen ni traducción, salvo que la licencia permita más.
- **Fuentes oficiales** (BCE, Reserva Federal, Banco de Inglaterra, Banco de España, BEA, SEC, ESMA, CNMV): publican sus notas para su difusión. Se citan con la fuente y el enlace. Conviene confirmar la política de reutilización de cada organismo: la del gobierno de EE. UU. es de dominio público, y la UE permite reutilizar, también con fines comerciales, citando la fuente.
- **Enlazar** a contenido de libre acceso no infringe derechos (TJUE, asunto Svensson, C-466/12).

## 1. Versión mínima viable

| Requisito | Cómo lo cumple la versión mínima |
|---|---|
| Mercados: Forex, índices, acciones, materias primas y criptomonedas | Cada noticia se etiqueta con uno o varios mercados. En la pestaña Noticias se filtra por mercado. |
| Noticias financieras y macroeconómicas | Fuentes: BCE, Reserva Federal, Banco de Inglaterra, Banco de España, BEA, SEC, ESMA y CNMV. |
| Bancos centrales y tipos de interés | Notas de prensa de los 4 bancos centrales, más las reuniones de política monetaria del BCE y la Fed en el calendario. |
| Inflación, empleo y PIB | Publicaciones y calendario de la BEA (EE. UU.). El calendario del INE (España) está preparado, pero el 7/12/2026 no respondía. Clasificación automática por palabras clave. |
| Resultados empresariales | Comunicaciones de las cotizadas españolas a la CNMV: información privilegiada y otra información relevante. |
| Decisiones regulatorias | SEC, ESMA y CNMV. |
| Eventos geopolíticos | Se detectan por palabras clave (sanciones, aranceles, conflictos…) en las fuentes oficiales. No hay todavía una fuente específica de geopolítica (ver sección 3). |
| Calendario económico | BCE, FOMC y BEA (y el INE cuando responda), con hora solo si la fuente la publica. |
| Alertas | Seis tipos configurables: impacto alto, tipos, inflación, empleo, resultados e inesperados. Aviso opcional del navegador. |
| Fiabilidad | Estados Retrasada o Histórica (ver sección 4). Hora de Madrid más la hora original de la fuente. Estado de cada fuente visible en la pestaña «Fuentes y costes». |

Para cada noticia se muestra:
- titular;
- fuente;
- enlace original;
- fecha y hora (en hora de Madrid, en UTC y tal como la da la fuente);
- estado del dato;
- mercados afectados;
- activos potencialmente relacionados;
- importancia estimada, con su motivo;
- resumen (extracto literal de la fuente);
- contexto, posibles escenarios y riesgos de interpretación.

---

## 2. Arquitectura

```
Fuentes oficiales (RSS, HTML, ICS)
        │  cada 10 min, desde el servidor (nunca desde el navegador)
        ▼
src/lib/servidor/radar.ts   descarga con tiempo límite (9 s) · caché 10 min · una fuente que falla no bloquea a las demás
        │
        ├─ src/lib/radar/xml.ts          lector RSS/Atom sin dependencias
        ├─ src/lib/radar/calendario.ts   lectores del BCE, el FOMC, la BEA y archivos ICS
        ├─ src/lib/radar/clasificar.ts   categorías, mercados, activos, importancia y «no programado»
        └─ src/lib/radar/fuentes.ts      catálogo de fuentes y comparativa de costes
        ▼
/api/radar/noticias   /api/radar/calendario   (públicas, JSON; la CDN de Vercel guarda 10 min)
        ▼
/radar   (página: Noticias · Calendario económico · Alertas · Fuentes y costes)
        └─ src/lib/radar/guia.ts  contexto, escenarios y riesgos por tipo de noticia
```

**Decisiones de diseño**
- **Sin base de datos ni datos personales.** El radar solo usa información pública. Las preferencias de alertas se guardan en el navegador del alumno (`fintradex.radar.*`), recogido en la política de cookies.
- **Sin claves de API.** Todas las fuentes son gratuitas y públicas.
- **Sin dependencias nuevas.** El lector de XML y el de ICS son propios y tienen pruebas.
- **Fallo controlado.** Si una fuente falla o cambia de formato, el radar lo indica y sigue con las demás. Nunca rellena huecos con contenido inventado.
- **Coste.** Cada 10 minutos se hacen 14 peticiones a fuentes oficiales. Cabe sin problema en el plan gratuito de Vercel.

---

## 3. Fuentes de información y costes

### Fuentes usadas (oficiales y gratuitas, probadas el 7/12/2026)

| Fuente | Qué aporta | Formato |
|---|---|---|
| BCE · notas de prensa | Decisiones, discursos y comunicados | RSS |
| Reserva Federal · notas de prensa | Política monetaria, regulación bancaria | RSS |
| Banco de Inglaterra · noticias | Política monetaria y estabilidad financiera | RSS |
| Banco de España · noticias | Comunicados, estadísticas y discursos | RSS |
| BEA · publicaciones | PIB, renta personal, PCE (inflación) y comercio de EE. UU. | RSS |
| SEC · notas de prensa | Regulación y sanciones en EE. UU. | RSS |
| ESMA · noticias | Regulación europea (incluido MiCA, criptoactivos) | RSS |
| CNMV · notas de prensa | Regulación española | RSS |
| CNMV · información privilegiada y otra información relevante | Resultados y operaciones de las cotizadas | RSS |
| Calendario del BCE | Reuniones de política monetaria | Página HTML oficial |
| Calendario del FOMC | Reuniones de la Fed | Página HTML oficial |
| Calendario de la BEA | PIB, PCE y otros datos de EE. UU., con hora | Página HTML oficial |
| Calendario del INE | IPC, EPA y PIB de España | ICS |

### Limitaciones detectadas y alternativas

| Fuente | Problema en la prueba | Alternativa |
|---|---|---|
| BLS (empleo e IPC de EE. UU.) | Error 403: bloquea las peticiones automáticas. | Su API oficial con registro gratuito; o Finnhub y Trading Economics (de pago). |
| Eurostat (IPCA, paro y PIB de la zona euro) | La dirección publicada del calendario ICS da error 404. | Localizar la nueva dirección en su web; mientras tanto, el BCE cubre la política monetaria de la zona euro. |
| INE (calendario) | No se pudo conectar ni desde el entorno de pruebas (error de certificado) ni desde Vercel (7/12/2026). El radar lo marca como «No disponible». | Su API JSON oficial (Tempus, servicios.ine.es) o descargar el ICS a mano. Mientras tanto, los datos de España llegan por las noticias del Banco de España y de la CNMV. |
| Geopolítica | No hay una fuente oficial única. GDELT (gratis) no respondió desde el entorno de pruebas. | GDELT desde producción, o un proveedor de noticias de pago. |
| Materias primas y cripto | No hay noticias oficiales específicas de mercado. | La EIA (energía, gratis) se puede añadir como fuente; para cripto, Marketaux o Finnhub. |

### Comparativa de costes

Precios consultados el 7/12/2026. Compruébalos antes de contratar.

| Proveedor | Coste | Comentario |
|---|---|---|
| Fuentes oficiales | **Gratis** | Lo que usa el radar. |
| Marketaux | Gratis 100 peticiones/día; planes de pago | Noticias con entidades. Gratis: 3 artículos por petición. |
| Finnhub | Gratis solo para uso personal; plan Basic de acciones 49,99 $/mes | El calendario económico es de pago. |
| Alpha Vantage | Gratis 25 peticiones/día; desde 49,99 $/mes | Muy limitado en gratis. |
| Trading Economics | Precio a medida (terceros citan desde unos 149 $/mes) | El calendario mundial más completo; hace falta licencia para redistribuir. |
| NewsAPI.org | Business 449 $/mes | Su plan gratis no se puede usar en una web publicada. |

**Recomendación.** Mantén la versión gratuita mientras el número de alumnos sea pequeño. El siguiente paso sería añadir la API gratuita de BLS y el calendario de Eurostat. Antes de pagar por un proveedor, comprueba que su licencia permite mostrar sus datos en una web pública.

---

## 4. Fiabilidad

- **No se inventan noticias.** Solo se muestra lo que publica cada fuente, con su enlace. Se descarta lo que no tiene fecha válida.
- **Noticia publicada frente a acontecimiento futuro.**
  - Las noticias tienen fecha de publicación pasada. Si una fuente diera una fecha futura, se descarta.
  - Los eventos futuros solo aparecen en el **Calendario**, marcados como «Programado».
- **Estado del dato.**
  - **Retrasada:** publicada en las últimas 48 horas. Se consulta cada 10 minutos, así que no es información en directo.
  - **Histórica:** publicada hace más de 48 horas. Se muestran hasta 30 días.
  - **Simulada:** el radar nunca muestra noticias simuladas. Solo los precios del simulador son simulados.
  - **En directo:** no disponible en esta versión.
- **Hora y zona horaria.**
  - Noticias: hora de Madrid (CET/CEST), hora UTC y la fecha original de la fuente con su zona.
  - Calendario: hora de Madrid y hora local del organismo, cuando la fuente la publica. Si no la publica, se indica «Hora no publicada por la fuente».

---

## 5. Diseño

- **Identidad FintradeX:** azul marino (`#0B1F3A`), blanco y dorado (`#C9A227`).
- **Banda azul marino** al principio de la página que explica, en dos líneas, qué es real, qué es estimado y qué no es en directo.
- **Etiquetas de cada noticia:**
  - dorado para el impacto alto;
  - azul para el impacto medio;
  - gris para el bajo;
  - verde para «Retrasada»;
  - rojo para «No programado».
- **Mercados** en chips dorados claros.
- **Guía educativa** en un recuadro dorado, separada de los datos de la fuente para que nunca se confunda con la noticia.
- **Diseño adaptable:** dos columnas en escritorio y una en móvil.

---

## 6. Instalación paso a paso

El radar ya forma parte de la web: no hay que instalar nada aparte, ni crear claves o tablas.

1. **Código.** Está en el repositorio. Al subirlo a la rama `main`, Vercel lo publica solo.
2. **Variables de entorno.** No necesita ninguna nueva.
3. **Prueba local.** Ejecuta:
   ```bash
   npm run radar:probar
   ```
   Muestra qué fuentes responden y unas cuantas noticias y eventos reales.
4. **Prueba en producción.** Abre estas direcciones:
   - `https://TU-DOMINIO/api/radar/noticias`: tiene que devolver noticias.
   - `https://TU-DOMINIO/radar`, pestaña «Fuentes y costes»: muestra el estado real de cada fuente.
5. **Añadir una fuente.**
   1. Añade una entrada en `FUENTES_NOTICIAS` o en `FUENTES_CALENDARIO` (`src/lib/radar/fuentes.ts`).
   2. Si es una página HTML de calendario, escribe su lector en `src/lib/radar/calendario.ts`, con una prueba en `tests/radar.test.ts`.
   3. Ejecuta `npm test` y `npm run radar:probar`.

## 7. Uso paso a paso (alumno)

1. Entra en **Radar** en el menú superior. No hace falta iniciar sesión.
2. **Noticias:**
   - Por defecto ves las de impacto **alto y medio**. En Importancia → «Todas» ves también las comunicaciones rutinarias.
   - Filtra por mercado, tipo de noticia, estado o fuente, o busca una palabra.
3. Pulsa **«Ver resumen, contexto y escenarios»** en una noticia. Lee primero el extracto de la fuente y la fecha; después, la guía educativa. Abre siempre la **fuente original** antes de sacar conclusiones.
4. **Calendario económico:** muestra las próximas decisiones de tipos y publicaciones de datos. Un evento «Programado» todavía no ha ocurrido.
5. **Alertas:**
   1. Marca qué quieres vigilar.
   2. Si quieres, pulsa «Activar avisos del navegador».
   3. Las alertas llegan mientras tengas FintradeX abierto.
   4. Pulsa «Marcar todas como vistas» para empezar de cero.
6. **Fuentes y costes:** mira qué fuentes funcionan ahora y qué alternativas hay.
7. **Practica en el simulador.** Antes de una decisión de tipos, anota en tu **diario** qué crees que pasará y por qué. Después, compáralo con lo que ocurrió.

> El radar es una herramienta educativa. No es asesoramiento financiero y no decide qué comprar o vender.
