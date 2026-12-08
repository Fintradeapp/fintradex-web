// Genera las plantillas de correo de Supabase Auth (supabase/emails/*.html) con un único diseño minimalista.
// Uso: node scripts/generar-correos.mjs
import { writeFileSync } from 'node:fs';

const WEB = 'https://fintradex-web.vercel.app';
const F = "font-family:'Segoe UI',Arial,Helvetica,sans-serif;";

function plantilla({ titulo, resumen, texto, boton, enlace, ayuda, pie }) {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${titulo}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#FFFFFF;">${resumen}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="background-color:#FFFFFF;">
  <tr><td align="center" style="padding:40px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;">
      <tr><td align="center" style="padding:0 0 8px 0;">
        <img src="${WEB}/email/logo-libro.png" width="112" height="72" alt="" style="display:block;border:0;outline:none;width:112px;height:72px;">
      </td></tr>
      <tr><td align="center" style="${F}padding:0 0 28px 0;font-size:20px;line-height:24px;font-weight:700;color:#0B1F3A;">Fintrade<span style="color:#C9A227;">X</span> <span style="font-weight:400;color:#4A5A72;">App</span></td></tr>
      <tr><td align="center" style="${F}padding:0 0 12px 0;font-size:22px;line-height:28px;font-weight:700;color:#0B1F3A;">${titulo}</td></tr>
      <tr><td align="center" style="${F}padding:0 0 28px 0;font-size:15px;line-height:23px;color:#0B1F3A;">${texto}</td></tr>
      <tr><td align="center" style="padding:0 0 32px 0;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td bgcolor="#0B1F3A" style="background-color:#0B1F3A;border-radius:8px;">
            <a href="${enlace}" style="display:inline-block;padding:14px 32px;${F}font-size:16px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:8px;">${boton}</a>
          </td>
        </tr></table>
      </td></tr>
      <tr><td style="${F}padding:16px 18px;font-size:14px;line-height:21px;color:#0B1F3A;background-color:#F4F6FA;border-left:3px solid #C9A227;border-radius:6px;">${ayuda}</td></tr>
      <tr><td align="center" style="${F}padding:28px 0 0 0;font-size:12px;line-height:18px;color:#8090A6;">${pie}<br>FintradeX App · Simulador de bolsa educativo con dinero virtual.</td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>
`;
}

const entrar = `<a href="${WEB}/entrar" style="color:#0B1F3A;font-weight:700;">${WEB.replace('https://', '')}</a>`;

const correos = {
  'confirmacion.html': plantilla({
    titulo: 'Activa tu cuenta',
    resumen: 'Te escribimos de FintradeX App: pulsa el enlace para activar tu cuenta.',
    texto: 'Hola, te escribimos de <strong>FintradeX App</strong>.<br>Pulsa el botón para activar tu cuenta. Solo hace falta una vez.',
    boton: 'Activar mi cuenta',
    enlace: '{{ .SiteURL }}/auth/confirmado?token_hash={{ .TokenHash }}&type=email',
    ayuda: `<strong>¿No te aclaras?</strong> Vuelve a la página de FintradeX (${entrar}), pulsa <strong>Entrar</strong> y escribe tu correo y tu contraseña. Ya está.<br><span style="color:#4A5A72;">Si la web te dice que tu cuenta aún no está activada, pulsa una vez el botón de este correo y vuelve a intentarlo.</span>`,
    pie: 'Si no te has registrado en FintradeX, ignora este correo.',
  }),
  'recuperar.html': plantilla({
    titulo: 'Cambia tu contraseña',
    resumen: 'Te escribimos de FintradeX App: pulsa el enlace para elegir una contraseña nueva.',
    texto: 'Hola, te escribimos de <strong>FintradeX App</strong>.<br>Pulsa el botón para elegir una contraseña nueva.',
    boton: 'Cambiar mi contraseña',
    enlace: '{{ .SiteURL }}/nueva-contrasena?token_hash={{ .TokenHash }}&type=recovery',
    ayuda: `<strong>¿Te has acordado de tu contraseña?</strong> No hace falta que hagas nada: vuelve a ${entrar}, pulsa <strong>Entrar</strong> y escribe tu correo y tu contraseña. Ya está.`,
    pie: 'Si no lo has pedido tú, ignora este correo: tu contraseña no cambiará.',
  }),
  'cambio-email.html': plantilla({
    titulo: 'Confirma tu nuevo correo',
    resumen: 'Te escribimos de FintradeX App: confirma tu nuevo correo.',
    texto: 'Hola, te escribimos de <strong>FintradeX App</strong>.<br>Pulsa el botón para usar <strong>{{ .NewEmail }}</strong> en tu cuenta.',
    boton: 'Confirmar el cambio',
    enlace: '{{ .SiteURL }}/auth/confirmado?token_hash={{ .TokenHash }}&type=email_change',
    ayuda: `<strong>¿No te aclaras?</strong> Vuelve a ${entrar}, pulsa <strong>Entrar</strong> y escribe tu correo y tu contraseña de siempre. Ya está.`,
    pie: 'Si no has pedido este cambio, ignora este correo: tu cuenta no cambiará.',
  }),
};

for (const [f, html] of Object.entries(correos)) writeFileSync(new URL(`../supabase/emails/${f}`, import.meta.url), html);
console.log('Plantillas generadas:', Object.keys(correos).join(', '));
