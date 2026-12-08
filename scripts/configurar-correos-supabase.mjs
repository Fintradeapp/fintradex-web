// Aplica en Supabase Auth la configuración de correos de FintradeX:
// URL del sitio, URL de redirección permitidas, asuntos y plantillas HTML con el logo.
// Uso: SUPABASE_ACCESS_TOKEN=sbp_... node scripts/configurar-correos-supabase.mjs https://fintradex-web.vercel.app
// El token personal se crea en supabase.com → Account → Access Tokens. No lo subas nunca al repositorio.
import { readFileSync } from 'node:fs';

const REF = process.env.SUPABASE_PROJECT_REF ?? 'vyiydiydzjvehhzpyrky';
const SITIO = (process.argv[2] ?? 'https://fintradex-web.vercel.app').replace(/\/+$/, '');
const token = process.env.SUPABASE_ACCESS_TOKEN;
const leer = (f) => readFileSync(new URL(`../supabase/emails/${f}`, import.meta.url), 'utf8');

const cuerpo = {
  site_url: SITIO,
  uri_allow_list: [`${SITIO}/**`, 'http://localhost:3000/**'].join(','),
  mailer_subjects_confirmation: 'Activa tu cuenta · FintradeX App',
  mailer_templates_confirmation_content: leer('confirmacion.html'),
  mailer_subjects_recovery: 'Cambia tu contraseña · FintradeX App',
  mailer_templates_recovery_content: leer('recuperar.html'),
  mailer_subjects_email_change: 'Confirma tu nuevo correo · FintradeX App',
  mailer_templates_email_change_content: leer('cambio-email.html'),
};

const r = await fetch(`https://api.supabase.com/v1/projects/${REF}/config/auth`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(cuerpo),
});
const t = await r.text();
if (!r.ok) { console.error(`Error ${r.status}: ${t.slice(0, 500)}`); process.exit(1); }
const c = JSON.parse(t);
console.log('Configuración aplicada:');
console.log('  site_url        =', c.site_url);
console.log('  uri_allow_list  =', c.uri_allow_list);
console.log('  asunto alta     =', c.mailer_subjects_confirmation);
console.log('  plantilla alta  =', (c.mailer_templates_confirmation_content ?? '').includes('logo-libro.png') ? 'FintradeX con logo' : 'otra');
console.log('  SMTP propio     =', c.smtp_host ? `${c.smtp_host} (${c.smtp_sender_name ?? 'sin nombre'} <${c.smtp_admin_email ?? ''}>)` : 'no (se envía desde Supabase)');
