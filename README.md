# FintradeX · Simulador de bolsa (web)

Simulador de bolsa **educativo** con **dinero virtual**, **precios simulados** y, además, **divisas del BCE y criptomonedas con precio real** (cada precio indica su origen). Reproduce las funciones de un simulador de bolsa online (cartera, órdenes a mercado y condicionales, stop loss y stop profit, CFD con garantías, retos entre amigos, ranking, comunidad, foros, perfiles e historial). Usa la identidad propia de FintradeX: azul marino, blanco y oro, logotipo propio y la mascota **FindiX AI**.

> **Importante.** No se conecta a ningún bróker y no ejecuta órdenes reales. Las cotizaciones las **genera el propio simulador**: no son reales y las empresas e índices son ficticios. Toda la interfaz lo indica con la etiqueta «Simulado».

## Tecnologías

- **Next.js 16** (App Router), **React 19**, **TypeScript** y **Tailwind CSS 4**.
- **Supabase**: PostgreSQL y Supabase Auth (email y contraseña, con confirmación por email).
- **Lightweight Charts** para los gráficos de velas, con indicadores (SMA, EMA, WMA, Bollinger, volumen, RSI, MACD, estocástico, ATR).
- **Vitest** para las pruebas unitarias y **Playwright** para la prueba de extremo a extremo.

## Cómo está protegida la parte financiera

- El navegador **solo** usa Supabase para iniciar sesión. Todos los datos pasan por `/api/*`, que comprueba el token del usuario.
- Todas las tablas están en el esquema `fx`, con RLS activado y **sin permisos** para `anon` ni `authenticated`. Solo el servidor, con la clave secreta, puede llamar a las funciones `public.fx_*`.
- Cada operación se valida en la base de datos: saldo, garantía, cantidades, horario de mercado, límites y stop-out al 50 %. Los precios los calcula el servidor; el navegador nunca los envía.
- La semilla de precios (`SEMILLA_MERCADO`) es secreta, así que nadie puede calcular precios futuros.

## Puesta en marcha

### 1. Base de datos (Supabase)

1. En Supabase, abre **SQL Editor → New query**.
2. Pega el contenido de `supabase/INSTALAR_TODO.sql` y pulsa **Run**. Se ejecuta **una sola vez** en un proyecto nuevo.

   Este archivo incluye `001_esquema.sql` a `004_mejoras.sql`. Si ya instalaste una versión anterior, ejecuta solo `004_mejoras.sql`. Si más adelante cambias solo las funciones, vuelve a ejecutar `002_funciones.sql`.
3. En **Authentication → URL Configuration**:
   - **Site URL**: la dirección de tu web, por ejemplo `https://fintradex.app`.
   - **Redirect URLs**: añade `http://localhost:3000/**` y `https://TU-DOMINIO/**`.
4. En **Authentication → Emails**, pon las plantillas de FintradeX (con logo) de `supabase/emails/` y, para que el remitente sea «FintradeX», configura un SMTP propio. Paso a paso en `docs/CORREOS.md`.
5. La región del proyecto debe estar en la UE (por ejemplo, Frankfurt) para que coincida con la política de privacidad.

### 2. Variables de entorno

Copia `.env.example` como `.env.local` y complétalo. La tabla resume qué es cada variable:

| Variable | Obligatoria | Para qué sirve |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Sí | Inicio de sesión. |
| `SUPABASE_SECRET_KEY` | Sí | Acceso del servidor a la base de datos. **No la publiques nunca.** |
| `SEMILLA_MERCADO` | Sí | Semilla secreta de los precios simulados. No la cambies después de publicar. |
| `CRON_SECRET` | Sí | Protege `/api/cron`. |
| `COINGECKO_API_KEY` | Recomendada | Clave gratuita «Demo» de CoinGecko. Sin ella, las criptomonedas reales pueden quedarse sin precio. Ver `docs/PRECIOS_REALES.md`. |
| `NEXT_PUBLIC_TITULAR_*`, `NEXT_PUBLIC_EMAIL_PRIVACIDAD` | Sí, para publicar | Datos del titular en el aviso legal y en la política de privacidad. Mientras falten, las páginas legales muestran un aviso. |
| `ANTHROPIC_API_KEY` | No | Activa el modo avanzado de FindiX AI con Claude. |

### 3. Ejecutar en local

```bash
npm install
```

```bash
npm run dev
```

Abre http://localhost:3000.

### 4. Publicar (Vercel)

1. Importa el proyecto en Vercel y crea en **Settings → Environment Variables** las mismas variables de `.env.local`.
2. `vercel.json` programa `/api/cron` **una vez al día** (03:00 UTC), porque el plan gratuito (Hobby) rechaza el despliegue si un cron se ejecuta más de una vez al día. Vercel envía `CRON_SECRET` automáticamente.

   Para tener valoraciones **cada hora**, elige una opción:
   - Con el plan Pro, cambia el `schedule` de `vercel.json` a `0 * * * *`.
   - Con Hobby, edita `supabase/005_cron_horario.sql` (tu dominio y tu `CRON_SECRET`) y ejecútalo en el SQL Editor de Supabase: programa con `pg_cron` y `pg_net` una llamada horaria a `/api/cron`.
3. Aunque no haya cron, las órdenes pendientes, los stops y los cierres forzosos de cada usuario se procesan en cuanto entra en la app: el sistema revisa cada intervalo de 15 segundos desde su última visita. El cron sirve para las valoraciones horarias (gráfico de evolución y ranking) y para procesar a quien no entra.

## Qué incluye

| Sección | Funciones |
|---|---|
| Registro y acceso | Nombre de usuario público, email y contraseña. Edad mínima de 14 años y casillas de consentimiento no premarcadas (se guarda la versión aceptada). Activación por email, recuperación de contraseña y reenvío de la activación. |
| Simulador («Mi Cartera») | Resumen de la cuenta: valoración, capital disponible, garantía usada, P&L flotante y comisiones. Incluye además: <ul><li>buscador por mercados y lista de seguimiento;</li><li>gráfico con 8 rangos e indicadores;</li><li>órdenes a mercado y condicionales, con precio de cancelación y caducidad;</li><li>contado y CFD;</li><li>stop loss y stop profit;</li><li>cálculo de la cantidad según el % de riesgo;</li><li>desglose y confirmación de la orden;</li><li>posiciones con cierre parcial;</li><li>órdenes pendientes cancelables;</li><li>tutorial guiado.</li></ul> |
| Historial, Evolución, Estadísticas, Diario | Operaciones, órdenes y movimientos. Curva de valor frente al capital aportado. Tasa de acierto, factor de beneficio, rachas, drawdown y resultados por valor. Diario con emociones. |
| FindiX AI | Análisis local de errores, riesgo, estadísticas, comparativas y preguntas de reflexión. El modo con Claude es opcional y pide consentimiento expreso. Nunca recomienda comprar ni vender. |
| Mercados y fichas | 54 instrumentos: acciones e índices ficticios de 9 países, divisas, oro, plata, Brent y criptomonedas, todos con precio simulado. Cada ficha tiene gráfico, datos y foro propio. |
| Retos | Crear un reto (fechas futuras) eligiendo el **capital inicial (500–100.000)** y la **moneda (EUR o USD)**. Cada participante recibe una **cartera propia del reto**, separada de su cuenta principal; solo se opera en ella entre el inicio y el fin, y no se puede añadir capital ni reiniciarla. Ranking por rentabilidad con el valor final fijado a la hora de fin. |
| Precios reales | 7 cruces del euro con el cambio oficial del **BCE** (un dato al día, «Real · cierre diario») y 5 criptomonedas de **CoinGecko** («Real · retrasado»). El resto de instrumentos siguen siendo ficticios («Simulado»). Página **Mercado real** con paneles de TradingView (solo de consulta, no se opera). Ver `docs/PRECIOS_REALES.md`. |
| Ranking | Clasificación general según la última valoración horaria. |
| Comunidad | Tu Rincón (tus operaciones y las de tus contactos), buscador de inversores, contactos y perfiles públicos. Todo respeta la privacidad y el retraso de publicación de cada usuario. |
| Foros | Mensajes por valor y respuestas. Edición, borrado y denuncia: un mensaje con 3 denuncias se oculta. Límite de 5 mensajes por minuto. |
| Cuenta | Perfil, privacidad, avisos, comunicaciones comerciales, cambio de contraseña y de email, añadir capital virtual y reiniciar la cuenta. Para el RGPD: **descargar mis datos (JSON)** y **eliminar mi cuenta**. |
| Radar de noticias | Noticias **reales** de 10 fuentes oficiales y gratuitas (BCE, Reserva Federal, Banco de Inglaterra, Banco de España, BEA, SEC, ESMA y CNMV, también la información relevante de las cotizadas). Cada noticia muestra titular, fuente, enlace original, fecha y hora (en hora de Madrid y como la da la fuente), mercados afectados, activos relacionados, importancia estimada, resumen literal de la fuente y una guía educativa con contexto, escenarios y riesgos de interpretación. Incluye calendario económico oficial (BCE, FOMC y BEA; el del INE está preparado pero no respondía el 7/12/2026), alertas configurables y una comparativa de fuentes y costes. Detalles en `docs/RADAR.md`. |
| Legal | Aviso legal, política de privacidad, condiciones de uso y política de cookies (solo técnicas). |

## Pruebas

```bash
npm test
```

Lanza las 15 pruebas unitarias: precios, horarios, velas, indicadores, estadísticas y FindiX.

```bash
npm run typecheck
```

```bash
npm run radar:probar
```

Consulta **de verdad** todas las fuentes del Radar y muestra cuáles responden. Necesita Internet. Detrás de un proxy, Node necesita `NODE_USE_ENV_PROXY=1` (el script ya lo pone).

La carpeta `e2e/` contiene una prueba de extremo a extremo (55 comprobaciones). Se ejecuta contra `e2e/supabase-simulado.mjs`, un **sustituto local de Supabase solo para pruebas**: implementa la RPC sobre un PostgreSQL local con el rol `service_role` y una autenticación mínima.

1. Crea en tu PostgreSQL local los roles `anon`, `authenticated` y `service_role` (este último con `bypassrls`), además de `auth.users`. Después ejecuta `supabase/INSTALAR_TODO.sql`.
2. Instala el cliente de PostgreSQL y arranca el sustituto:
   ```bash
   npm i -D pg
   ```
   ```bash
   DATABASE_URL=postgres://... node e2e/supabase-simulado.mjs
   ```
3. En otra terminal, compila y arranca la app apuntando al sustituto (son dos comandos):
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=x SUPABASE_SECRET_KEY=sb_secret_dummy CRON_SECRET=prueba npx next build
   ```
   ```bash
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=x SUPABASE_SECRET_KEY=sb_secret_dummy CRON_SECRET=prueba npx next start
   ```
4. Lanza la prueba:
   ```bash
   node e2e/recorrido.mjs
   ```

## Límites conocidos

- **Precios simulados.** Para mostrar cotizaciones reales hace falta contratar un proveedor de datos con licencia de redistribución y añadirlo como fuente en `src/lib/mercado.ts`. En ese caso, cada precio debe indicar si es real, retrasado o simulado.
- **Producción.** La web publicada ya conecta con Supabase. Falta probar en producción el registro con email y el ciclo completo de órdenes.
- **Radar de noticias.** Solo fuentes oficiales; no es información en directo (consulta cada 10 minutos). La clasificación (importancia, mercados, activos) es automática por palabras clave y puede equivocarse. Si una fuente cambia su formato o deja de responder, el radar lo indica en «Fuentes y costes» y sigue con las demás. BLS y el calendario de Eurostat no están incluidos todavía (ver `docs/RADAR.md`).
- **Revisión jurídica.** Los textos legales son un borrador. Un profesional debe revisarlos antes de publicar, y hay que completar los datos del titular.
- **Diseño.** Las funciones están inspiradas en un simulador existente, pero el código, los textos, el logotipo y el diseño son propios.
