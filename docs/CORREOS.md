# Correos de FintradeX (alta, contraseña y cambio de email)

Diseño minimalista: fondo blanco, logo, «FintradeX App», un solo botón y un recuadro de ayuda («¿No te aclaras? Vuelve a la web, pulsa Entrar y escribe tu correo y tu contraseña»). Vista previa: `supabase/emails/vista-previa-confirmacion.png`.

Los correos de la cuenta los envía **Supabase Auth**. Para que salgan con la marca FintradeX y funcionen bien hay que configurar 3 cosas en Supabase. Este repositorio trae todo lo necesario:

| Archivo | Para qué |
|---|---|
| `supabase/emails/confirmacion.html` | Correo de activación de cuenta |
| `supabase/emails/recuperar.html` | Correo para cambiar la contraseña |
| `supabase/emails/cambio-email.html` | Correo para confirmar un correo nuevo |
| `supabase/emails/ASUNTOS.txt` | Asuntos de los tres correos |
| `public/email/logo-libro.png` | Logo que se muestra en los correos (se publica en `https://fintradex-web.vercel.app/email/logo-libro.png`) |
| `scripts/generar-correos.mjs` | Vuelve a generar los tres HTML con el mismo diseño (`node scripts/generar-correos.mjs`) |
| `scripts/configurar-correos-supabase.mjs` | Aplica los pasos 1 y 2 automáticamente con un token de Supabase |

## Paso 1 · Direcciones (imprescindible)

En Supabase, abre **Authentication → URL Configuration**:

- **Site URL:** `https://fintradex-web.vercel.app`
- **Redirect URLs:** añade `https://fintradex-web.vercel.app/**`. Para pruebas en tu ordenador, añade también `http://localhost:3000/**`.

Pulsa **Save**.

Sin esto, los enlaces de los correos pueden llevar a un dominio que no existe, como el antiguo `fintradex-ceo-2676.vercel.app`, o a `localhost`.

## Paso 2 · Plantillas con el logo

> **Importante:** en el plan gratuito, Supabase **no deja cambiar las plantillas** mientras se use su servicio de correo («Email template modification is not available for free tier projects using the default email provider»). Primero haz el **paso 3 (SMTP propio)**; después ya se pueden pegar las plantillas o aplicarlas con el script.

Abre **Authentication → Emails → Templates**. Para cada plantilla:
1. Elige la plantilla.
2. Copia el **asunto** de `ASUNTOS.txt` en **Subject**.
3. En **Message body**, pulsa **Source**, borra todo y pega el contenido completo del archivo HTML.
4. Pulsa **Save**.

| Plantilla en Supabase | Archivo |
|---|---|
| Confirm signup | `confirmacion.html` |
| Reset password | `recuperar.html` |
| Change email address | `cambio-email.html` |

Las plantillas llevan a la web con un enlace `token_hash`. Así la cuenta se activa y la sesión se abre **aunque el correo se abra en otro dispositivo**, por ejemplo en el móvil.

**Alternativa automática:**
1. Crea un token en supabase.com → **Account → Access Tokens**.
2. Ejecuta:
   ```bash
   SUPABASE_ACCESS_TOKEN=sbp_tu_token node scripts/configurar-correos-supabase.mjs https://fintradex-web.vercel.app
   ```
3. Borra el token después. Da acceso completo a tu cuenta de Supabase.

## Paso 3 · Remitente «FintradeX» (SMTP propio)

Con el servicio de correo incluido en Supabase, los correos siempre salen de `noreply@mail.app.supabase.io`. Ese servicio, además, tiene un límite muy bajo de envíos por hora y no se recomienda para producción. Para que el remitente sea **FintradeX <no-responder@fintradexapp.com>** necesitas un proveedor de correo; Resend y Brevo tienen planes gratuitos.

1. Crea una cuenta en el proveedor y **verifica tu dominio** `fintradexapp.com`. El proveedor te da unos registros DNS (SPF, DKIM) que debes añadir donde tengas registrado el dominio.
2. El proveedor te da los datos SMTP: servidor, puerto, usuario y contraseña.
3. En Supabase, abre **Authentication → Emails → SMTP Settings**, activa **Enable Custom SMTP** y rellena:
   - **Sender email:** `no-responder@fintradexapp.com`
   - **Sender name:** `FintradeX`
   - **Host, Port, Username, Password:** los que te dé el proveedor.
4. Pulsa **Save**. Después, en **Rate Limits**, sube el límite de correos por hora si lo necesitas.

La contraseña SMTP se escribe solo en Supabase. No la pongas en el código ni la envíes por chat.

## Comprobar

1. Regístrate en `https://fintradex-web.vercel.app/registro` con un correo que no esté ya registrado.
2. Comprueba el correo que llega:
   - el remitente es FintradeX (tras el paso 3);
   - lleva el logo y el nombre «FintradeX App»;
   - el botón «Activar mi cuenta» lleva a `fintradex-web.vercel.app/auth/confirmado` y muestra «¡Bienvenido a FintradeX!».
3. Si ves «El enlace ha caducado o ya se usó», entra con tu contraseña o pide un correo nuevo desde esa misma página.
