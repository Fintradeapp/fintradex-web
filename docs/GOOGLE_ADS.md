# Google Ads: cómo preparar la cuenta para que aprueben los anuncios

Revisado el 9-12-2026 con las políticas de Google Ads (consultadas a través del buscador; ábrelas antes de lanzar). Nadie puede garantizar la aprobación: la decide Google.

## Hecho en la web

| Requisito de Google | Dónde está |
|---|---|
| Página de destino clara, rápida, que funciona en móvil y sin pantallas que tapen el contenido | `/empieza` (la intro animada no sale si se llega desde un anuncio con `gclid` o `utm_`, ni en las páginas de aterrizaje y legales, ni a los robots) |
| Quién está detrás y qué hace el negocio | `/sobre-fintradex` |
| Contacto que funciona | `/contacto` (formulario guardado en `fx.contacto`, con límite de 5 mensajes por hora y IP) |
| Precio visible antes de comprometerse | `/empieza` dice «Precio: 0 €»; `/pack` dice que aún no está a la venta |
| Avisos de riesgo y textos legales | `/legal/*` y `/legal/riesgos` |
| Rastreable | `robots.txt` y `sitemap.xml` |

Los mensajes del formulario se leen en Supabase → SQL Editor:

```sql
select id, creado, nombre, email, asunto, mensaje from fx.contacto where not atendido order by creado;
update fx.contacto set atendido = true where id = 1; -- tras responder
```

## Lo que falta y solo puedes hacer tú

1. **Datos del titular** (variables `NEXT_PUBLIC_TITULAR_*` en Vercel). Hoy las páginas legales, `/contacto` y `/sobre-fintradex` muestran «[NOMBRE O RAZÓN SOCIAL DEL TITULAR]». Google rechaza los sitios que ocultan quién está detrás (políticas de prácticas comerciales inaceptables y de tergiversación). **Sin esto, lo más probable es que rechacen los anuncios.**
2. **Verificación del anunciante** en Google Ads: te la pedirá Google con tu documento de identidad o los datos de tu empresa. El nombre debe coincidir con el titular de la web.
3. **Dominio propio** (recomendado): un subdominio de `vercel.app` funciona, pero un dominio propio da más confianza a Google y a los usuarios. Cuando lo tengas, pon `NEXT_PUBLIC_URL_WEB` en Vercel con la nueva dirección para que `robots.txt` y `sitemap.xml` la usen.
4. **Plan de Vercel**: con anuncios, la web es uso comercial; el plan Hobby no lo permite.

## Cómo hacer los anuncios para no tener problemas

- **URL final:** `https://fintradex-web.vercel.app/empieza`.
- **Anuncia el simulador educativo y el recurso gratuito, no el trading.** Google restringe los anuncios de CFD, forex y productos especulativos complejos (exigen licencia y certificación) y prohíbe los de señales o consejos de trading. Los cursos que solo enseñan conceptos quedan fuera, según guías de terceros, pero no hay confirmación oficial: no menciones CFD, forex, apalancamiento ni cripto en los anuncios.
- **Sin promesas de dinero:** nada de «gana», «ingresos», «rentabilidad», «hazte rico», «libertad financiera».
- **Ejemplos de anuncio que cumplen:**
  - Títulos: «Simulador de bolsa gratis» · «Aprende a invertir sin riesgo» · «Practica con dinero virtual» · «Retos de bolsa con amigos».
  - Descripciones: «Simulador educativo en español con dinero virtual. Crea tu cuenta gratis.» · «Practica compra, venta y stop loss sin arriesgar tu dinero. Sin tarjeta.»
- **Palabras clave sugeridas:** simulador de bolsa, simulador de bolsa gratis, aprender a invertir en bolsa, juego de bolsa, bolsa para principiantes.
- **Palabras clave negativas:** señales, signals, forex, cfd, broker, bróker, apalancamiento, ganar dinero, ingresos, cripto, bitcoin, opciones binarias, copy trading.
- **Países:** empieza solo por España.

## Si añades la etiqueta de Google Ads (conversiones)

Hoy la web no usa cookies de analítica ni publicidad, por eso no tiene banner de cookies. Si añades la etiqueta de Google Ads, hace falta antes un banner de consentimiento con Consent Mode v2 (obligatorio en la UE) y actualizar `/legal/cookies` y `/legal/privacidad`. Puedes lanzar los anuncios sin etiqueta y medir los registros en Supabase.
