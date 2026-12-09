# Lanzamiento del pack de materiales

Estado a 9 de diciembre de 2026: **el pack no está a la venta**. Está preparado lo que se puede hacer sin cuentas ni datos personales del titular. La cuota de autónomos queda fuera de este plan.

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
5. **Cuenta de Gumroad** (gumroad.com): créala tú, con tus datos y tu cuenta bancaria. Nunca compartas la contraseña ni las claves con nadie.
6. **Productos en Gumroad**: crea los dos con la ficha de abajo y sube los 4 PDF. Activa la casilla de consentimiento para el contenido digital si Gumroad la ofrece; si no, añade el texto del apartado 7 de `/legal/venta` en la descripción.
7. **Compra de prueba** con tu propia tarjeta y reembolso desde el panel de Gumroad. Comprueba que llega el correo con los PDF.
8. **Avisar a la lista de espera** (ver abajo) y cambiar en la web el texto «todavía no está a la venta» por el enlace de compra (lo puedo hacer yo cuando me pases la URL pública del producto).

## Ficha de Gumroad

**Producto 1 · Pack de materiales FintradeX** · precio previsto 29 € (24 € los primeros 7 días)

> Cuatro materiales en español para estudiar los mercados con método y practicarlo después en el simulador gratuito de FintradeX, con dinero virtual.
>
> - Ebook «Trading desde cero»: 28 capítulos y 6 anexos (PDF de 91 páginas). Mercados, órdenes, análisis técnico y fundamental, gestión del riesgo, psicología, TradingView, Pine Script y backtesting. Con ejercicios y soluciones.
> - Curso «Claude para trading»: 20 lecciones y 6 anexos (PDF de 35 páginas). Cómo usar Claude como apoyo de estudio: documentos, CSV, capturas, Pine Script, backtesting y una rutina de investigación.
> - Biblioteca de prompts: 40 prompts en 6 categorías (PDF de 53 páginas), cada uno con objetivo, datos necesarios, ejemplo, limitaciones y advertencias.
> - Casos prácticos: un método de 17 puntos aplicado a 9 casos con datos simulados, incluidos los casos en que el análisis falla (PDF de 15 páginas).
>
> Puedes leer muestras gratis en fintradex-web.vercel.app/pack antes de comprar.
>
> Qué no es: no es asesoramiento financiero, no incluye señales y no promete ganancias. Operar en los mercados, y en especial con CFD, puede suponer la pérdida de todo el capital.
>
> Contenido digital de entrega inmediata. Condiciones de venta y devoluciones: fintradex-web.vercel.app/legal/venta

**Producto 2 · Ebook «Trading desde cero»** · precio previsto 19 €: el mismo texto, solo con el primer punto.

## Dar acceso en la web a quien compra

Hasta que haya una integración automática (requiere la clave de API de Gumroad y se puede hacer después), el acceso se da a mano en Supabase → SQL Editor, con el correo de la compra:

```sql
insert into fx.acceso_materiales (uid, origen)
select id, 'gumroad' from auth.users where email = 'CORREO_DEL_COMPRADOR'
on conflict (uid) do nothing;
```

Si la persona pide la devolución: `delete from fx.acceso_materiales where uid = (select id from auth.users where email = 'CORREO');`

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

Preguntas para el profesional: ¿basta la casilla de Gumroad para el consentimiento del art. 103.m? ¿Mantener la garantía voluntaria de 14 días? ¿Edad mínima para comprar? ¿Hace falta un aviso específico por la guía de la CNMV sobre finfluencers en las redes sociales?
