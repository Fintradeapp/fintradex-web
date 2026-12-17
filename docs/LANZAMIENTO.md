# Lanzamiento del pack de materiales

Estado a 17 de diciembre de 2026 (plataforma: Stripe Managed Payments; antes Payhip, cambiada el 17-12-2026): **el pack no está a la venta**. Está preparado lo que se puede hacer sin cuentas ni datos personales del titular. La cuota de autónomos queda fuera de este plan.

## Ya hecho en la web

| Pieza | Dónde | Probado |
|---|---|---|
| Página del pack (sin precio, «todavía no está a la venta») | `/pack` | Sí, en local y en producción |
| Lista de espera con consentimiento expreso, alta y baja | `/pack` · API `pack/lista` · tabla `fx.lista_espera` | Sí, en local |
| Recurso gratuito (lead magnet) de 4 páginas, para usuarios registrados | `/pack` · `/api/descargas/checklist` · `recursos/` | Sí, en local |
| Condiciones de venta y devoluciones (borrador) | `/legal/venta` | Carga |
| Aviso de riesgos | `/legal/riesgos` | Carga |
| Privacidad: finalidad «lista de espera» añadida | `/legal/privacidad` | Carga |

El PDF del recurso gratuito está en el repositorio, que es público: cualquiera puede bajarlo desde GitHub. Es contenido gratuito, así que no es un problema, pero no pongas ahí nada de pago.

## Lo que tiene que hacer el titular (en este orden)

1. **Datos del titular** en Vercel → proyecto *fintradex-web* → Settings → Environment Variables: `NEXT_PUBLIC_TITULAR_NOMBRE`, `NEXT_PUBLIC_TITULAR_NIF`, `NEXT_PUBLIC_TITULAR_DIRECCION`, `NEXT_PUBLIC_EMAIL_PRIVACIDAD` y, solo si vendes como sociedad, `NEXT_PUBLIC_TITULAR_REGISTRO` (datos del Registro Mercantil). Después, *Redeploy*. Desaparece el aviso «Borrador pendiente de completar».
2. **Revisión legal** de `/legal/venta`, `/legal/riesgos`, `/legal/privacidad` y `/legal/condiciones` por un profesional. Decide si mantienes la garantía voluntaria de 14 días (apartado 8 de las condiciones de venta).
3. **Alta en Hacienda** (modelo 036/037) con un asesor.
4. **Plan de Vercel**: el plan Hobby es solo para uso no comercial. Antes de vender, pasa a Pro (20 $/mes) o confirma con Vercel que tu uso está permitido.
5. **Cuenta de Stripe** (stripe.com, sin cuota): créala tú, con tus datos y tu cuenta bancaria. Nunca compartas la contraseña ni las claves secretas con nadie, tampoco en el chat.
6. **Activar Managed Payments** en el panel de Stripe (Settings → Managed Payments). Stripe revisa si tu negocio cumple los requisitos; si tienes dudas sobre el material educativo de trading, pregúntales antes de vender. Comisión: 1,5 % + 0,25 € (tarjeta estándar del EEE) + 3,5 % de Managed Payments por venta (página de precios de Stripe, 17-12-2026).
7. **Productos**: crea cada producto con la ficha de abajo, con el código fiscal `txcd_10302000` (Digital Books - downloaded - non subscription - with permanent rights), que está en la lista de códigos admitidos por Managed Payments. Los PDF no se suben a Stripe: se descargan desde la web. Crea un **Payment Link** por producto, con precio «impuestos incluidos», Managed Payments activado y «Requerir aceptación de las condiciones del servicio». En Configuración → Detalles públicos de la empresa, pon `https://www.fintradexapp.com/legal/venta` como URL de las condiciones y `https://www.fintradexapp.com/legal/privacidad` como política de privacidad. Con Managed Payments Stripe **no permite texto propio** en la casilla (comprobado en el sandbox: «You cannot use custom_text with Managed Payments»): la casilla dice «Acepto las Condiciones de servicio y la Política de privacidad de FintradeX» y la renuncia al desistimiento está en el apartado 7 de esas condiciones. Pregunta al profesional si basta. En «Después del pago», redirige a `https://www.fintradexapp.com/pack`.
8. **Webhook (alta automática)**: en Stripe → Developers → Webhooks → *Add endpoint*, URL `https://www.fintradexapp.com/api/stripe/webhook`, eventos `checkout.session.completed`, `checkout.session.async_payment_succeeded` y `charge.refunded`. Copia el *Signing secret* (whsec_...) y en Vercel → Settings → Environment Variables crea `STRIPE_WEBHOOK_SECRET` con ese valor y `STRIPE_ENLACES_PACK` con el id del Payment Link del pack (plink_..., en la URL del enlace dentro del panel); si hay varios, sepáralos con comas. Después, *Redeploy*. En el Payment Link, en «Después del pago», pon que redirija a `https://www.fintradexapp.com/pack`. Haz primero todo esto en el **modo de prueba** de Stripe (otro endpoint y otro secreto) y cambia a modo real al terminar.
9. **Compra de prueba** con tu propia tarjeta y reembolso desde el panel de Stripe. Comprueba que llegan el recibo y la factura de Link, que en Supabase aparece la fila en `fx.compras` y que, entrando con el correo de la compra, se descargan los PDF desde la web. Reembolsa y comprueba que el acceso desaparece.
10. **Avisar a la lista de espera** (ver abajo) y cambiar en la web el texto «todavía no está a la venta» por el enlace de compra (lo puedo hacer yo cuando me pases la URL pública del producto).

## Ficha de producto (Stripe)

**Producto 1 · Pack de materiales FintradeX** · precio previsto 29 € (24 € los primeros 7 días)

> Cuatro materiales en español para estudiar los mercados con método y practicarlo después en el simulador gratuito de FintradeX, con dinero virtual.
>
> - Ebook «Trading desde cero»: 28 capítulos y 6 anexos (PDF de 91 páginas). Mercados, órdenes, análisis técnico y fundamental, gestión del riesgo, psicología, TradingView, Pine Script y backtesting. Con ejercicios y soluciones.
> - Curso «Claude para trading»: 20 lecciones y 6 anexos (PDF de 35 páginas). Cómo usar Claude como apoyo de estudio: documentos, CSV, capturas, Pine Script, backtesting y una rutina de investigación.
> - Biblioteca de prompts: 40 prompts en 6 categorías (PDF de 53 páginas), cada uno con objetivo, datos necesarios, ejemplo, limitaciones y advertencias.
> - Casos prácticos: un método de 17 puntos aplicado a 9 casos con datos simulados, incluidos los casos en que el análisis falla (PDF de 15 páginas).
>
> Puedes leer muestras gratis en www.fintradexapp.com/pack antes de comprar.
>
> Qué no es: no es asesoramiento financiero, no incluye señales y no promete ganancias. Operar en los mercados, y en especial con CFD, puede suponer la pérdida de todo el capital.
>
> Contenido digital de entrega inmediata. Condiciones de venta y devoluciones: www.fintradexapp.com/legal/venta

**Producto 2 · Ebook «Trading desde cero»** · precio previsto 19 €: el mismo texto, solo con el primer punto.

## Prueba en el sandbox de Stripe (17-12-2026)

Sandbox «FintradeX pruebas», creado con la CLI de Stripe. Plan de Stripe (`stripe tools plan`, aceptado): Payment Links con Managed Payments para producto digital de pago único. Producto de prueba `prod_VpP9Ll9ipzZhKN` (txcd_10302000, 29 € IVA incluido) y Payment Link `plink_1UnkLHPFlaicdyNFAU8xpIlF` con Managed Payments, aceptación de condiciones obligatoria y redirección a `/pack`.

Compra con la tarjeta de prueba 4242 desde una dirección de Madrid: Checkout mostró «IVA (4 % incluido) 1,12 €» y «Vendido a través de Link», redirigió a `/pack` y el webhook (local, con `stripe listen`) recibió `checkout.session.completed` con el correo, el `payment_link` y el `payment_intent`, y registró la compra con acceso. Reembolso total con la CLI: llegó `charge.refunded` y se marcó la compra como reembolsada. La base de datos era simulada en esta prueba; falta repetirla contra la web publicada con el secreto del webhook en Vercel.

Webhook del sandbox creado con la CLI hacia `https://www.fintradexapp.com/api/stripe/webhook` (los tres eventos). En Vercel (Production): `STRIPE_ENLACES_PACK` con el Payment Link del sandbox y `STRIPE_WEBHOOK_SECRET` con el secreto de ese webhook. **Antes de vender**, cambia los dos por los del modo real y vuelve a publicar.

Adaptive Pricing está activado por defecto: a un comprador de fuera de la zona euro le ofrece pagar en su moneda (el importe que llega al webhook puede no ser 29 €), por eso el webhook no comprueba el importe.

## Dar acceso en la web a quien compra

Automático desde el 17-12-2026: el webhook de Stripe (`src/app/api/stripe/webhook`) guarda cada pago en `fx.compras` y la web da acceso a la cuenta de FintradeX con ese correo, ya confirmado, también si se registra después de pagar. Solo dan acceso los Payment Links de `STRIPE_ENLACES_PACK`; las demás compras se guardan sin acceso. Un reembolso total retira el acceso; uno parcial no. Probado en local con eventos firmados simulados y en la base de datos con una compra de prueba deshecha; falta probarlo con Stripe real (paso 9).

Ver las compras: `select creado, email, importe, moneda, estado, modo, da_acceso from fx.compras order by creado desc;`

Si alguien pagó con otro correo, dale acceso a mano en Supabase → SQL Editor, con el correo de su cuenta:

```sql
insert into fx.acceso_materiales (uid, origen)
select id, 'stripe' from auth.users where email = 'CORREO_DEL_COMPRADOR'
on conflict (uid) do nothing;
```

Si la persona pide la devolución: `delete from fx.acceso_materiales where uid = (select id from auth.users where email = 'CORREO');`

## Abrir la venta en la web (interruptor)

La web muestra «todavía no está a la venta» mientras no existan estas dos variables en Vercel (Production). Al ponerlas y volver a desplegar, aparecen el precio y el botón «Comprar el pack» en /pack, y cambian los textos de inicio, /aprende, /sobre-fintradex, la biblioteca de prompts, el aviso de acceso y el aviso de /legal/venta (se oculta).

- `NEXT_PUBLIC_PACK_URL_COMPRA`: el Payment Link real, `https://buy.stripe.com/...`. Los enlaces `test_` se ignoran a propósito.
- `NEXT_PUBLIC_PACK_PRECIO`: el precio tal como se verá: `49,99 €`.
- Materiales sueltos (opcional): `NEXT_PUBLIC_LIBRO_PRECIO` = `19,99 €` y un enlace real por material en `NEXT_PUBLIC_URL_COMPRA_EBOOK`, `_CURSO_CLAUDE`, `_PROMPTS` y `_CASOS`. Cada tarjeta de /pack muestra «Comprar solo este · 19,99 €» si su enlace existe.
- Webhook: `STRIPE_ENLACES_LIBROS` = `plink_…=ebook,plink_…=curso-claude,plink_…=prompts,plink_…=casos`. Quien compra un material suelto solo accede a ese (texto completo y PDF); el pack da los cuatro.

El botón añade `?prefilled_email=` con el correo de la cuenta si hay sesión, para que el pago quede ligado a esa cuenta.

Antes de ponerlas, en el mismo despliegue: `STRIPE_WEBHOOK_SECRET` con el secreto del webhook en modo real, y `STRIPE_ENLACES_PACK` y `STRIPE_ENLACES_LIBROS` con los `plink_` reales (ahora tienen los del sandbox). Probado en local con un enlace inventado: con las variables vacías no cambia nada; con ellas aparece el botón.

Para cerrar la venta, borra las dos variables y vuelve a desplegar.

### Precios (decididos el 17-12-2026)

Pack con los cuatro materiales: **49,99 €**. Cada material suelto: **19,99 €**. IVA incluido (en España, 4 % para libros electrónicos; en otros países, el suyo; lo calcula y declara Stripe como vendedor). Neto aproximado tras quitar el IVA del país del comprador y las comisiones de Managed Payments (3,5 %) y de tarjeta (1,5 % + 0,25 €): por pack, de unos 38,6 € (IVA del 21 %) a unos 45,3 € (IVA del 4 %); por material, de unos 15,3 € a unos 18,0 €. Antes de tus impuestos. Cifras orientativas: confírmalas en el panel de Stripe.

Sandbox (17-12-2026): pack `plink_1UnlssPFlaicdyNFNHcDhGF9` (49,99 €); ebook `plink_1UnlsvPFlaicdyNF5icXUDCB`, curso `plink_1UnlsxPFlaicdyNFBFQIAbFu`, prompts `plink_1Unlt0PFlaicdyNFsqsdLpEg`, casos `plink_1Unlt2PFlaicdyNF2yinVJRu` (19,99 € cada uno). El enlace antiguo de 29 € está desactivado. Migración `019_compras_por_material`: la tabla `fx.compras` guarda `producto` (`pack` o el material).

### Modo real (17-12-2026)

Cuenta `acct_1UndOHANjSMKoPWy` verificada (cobros y pagos activos). Creados en modo real: productos y precios del pack (`price_1Unm3AANjSMKoPWylxFVlHEr`, 49,99 €), ebook (`price_1Unm3CANjSMKoPWylrrA7OPX`), curso (`price_1Unm3EANjSMKoPWyKvdM9KCV`), prompts (`price_1Unm3GANjSMKoPWy6TToiPgq`) y casos (`price_1Unm3IANjSMKoPWySDctKmpD`), a 19,99 € cada uno; y el webhook `we_1Unm3XANjSMKoPWyriWWifD1` hacia /api/stripe/webhook.

Pendiente: los Payment Links. Stripe exige antes la URL de condiciones en Ajustes → Datos de la empresa → Datos públicos (Condiciones del servicio: https://www.fintradexapp.com/legal/venta; Privacidad: https://www.fintradexapp.com/legal/privacidad). Y el secreto del webhook real en `STRIPE_WEBHOOK_SECRET` de Vercel (se copia del panel: Desarrolladores → Webhooks → el endpoint → Secreto de firma → Mostrar).

## Exportar la lista de espera

En Supabase → SQL Editor:

```sql
select u.email, l.creado, l.version
from fx.lista_espera l join auth.users u on u.id = l.uid
order by l.creado;
```

Importa el resultado en Brevo (plan gratuito) indicando que los contactos dieron su consentimiento en FintradeX, con la fecha. Solo escribe a quien está en esta lista y añade siempre un enlace de baja.

La política de privacidad dice que la lista se conserva como máximo 12 meses después de abrir la venta. Pasado ese plazo, bórrala:

```sql
delete from fx.lista_espera;
```

## Revisión propia de los textos legales (9-12-2026)

No sustituye la revisión de un profesional. Añadido tras comparar los textos con la información obligatoria:

- Condiciones de venta: formato y requisitos técnicos (art. 97 TRLGDCU), quién puede comprar y pasos de la contratación, idioma y confirmación por correo (art. 27 LSSI), garantía legal de conformidad de dos años para contenido digital de suministro único, y que la confirmación recoge el consentimiento a la entrega inmediata.
- Privacidad: compras (qué datos llegan de la plataforma, base jurídica y conservación), plazo de conservación de la lista de espera y la plataforma de pago como destinataria.
- Aviso legal: derechos de autor de los materiales, datos registrales si el titular es una sociedad y ley aplicable.
- Condiciones de uso: los materiales completos son de pago y remiten a las condiciones de venta.

Preguntas para el profesional: ¿cómo recoge el Checkout de Stripe el consentimiento del art. 103.m y basta? ¿Qué exige el botón de desistimiento de la Directiva (UE) 2023/2673 desde el 19 de junio de 2026 cuando el comprador ya ha renunciado al desistimiento? ¿Cómo se registran las ventas cuando Stripe (Link) es el comerciante registrado y qué impuestos aplican en los países donde Managed Payments no gestiona el impuesto indirecto? ¿Mantener la garantía voluntaria de 14 días? ¿Edad mínima para comprar? ¿Hace falta un aviso específico por la guía de la CNMV sobre finfluencers en las redes sociales?

## Por qué Stripe Managed Payments (17-12-2026)

Stripe, a través de Link, es el comerciante registrado: calcula, cobra, declara e ingresa el IVA o el impuesto indirecto en más de 80 países, envía recibos y facturas al comprador y gestiona disputas y soporte del pago (documentación oficial de Stripe). Admite vendedores de España y libros digitales. Lemon Squeezy queda descartada: según varias fuentes, cerró los registros nuevos el 16-11-2026 y deja de cobrar el 31-03-2027. Las ventas fuera de esos países y el impuesto sobre la renta siguen siendo cosa del titular.

Neto estimado de un pack de 29 € con IVA incluido, comprador en España: 22,26 € (29 − 5,03 de IVA − 0,69 de tarjeta − 1,02 de Managed Payments). Cálculo propio con las tarifas publicadas; compruébalo con tu primera venta.

## Comparativa anterior (Payhip)

Comparativa del 9-12-2026 (comisiones de las páginas oficiales y notas de Trustpilot, vistas a través del buscador; ábrelas para confirmar):

- Payhip (elegida entonces): 5 % + Stripe (1,5 % + 0,25 € con tarjeta estándar del EEE). Sin cuota. Revende y declara el IVA de las ventas a la UE y el Reino Unido. Trustpilot 4,5/5, unas 400 reseñas.
- Systeme.io: 0 % de comisión propia, el IVA lo gestionas tú. Trustpilot 4,8/5, unas 8.000.
- Gumroad: 10 % + 0,50 $ + procesamiento. Trustpilot 1,5/5, unas 400, con quejas por pagos retenidos.
- Paddle y Polar: descartadas porque sus normas prohíben vender estrategias de trading o asesoramiento de inversión.

Neto estimado de un pack de 29 € con IVA incluido, comprador en España: 21,83 € (29 − 5,03 de IVA − 1,45 de Payhip − 0,69 de Stripe).
