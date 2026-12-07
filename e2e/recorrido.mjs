import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
let pw; try { pw = require('playwright'); } catch { pw = createRequire('/opt/')('playwright'); }
const B = 'http://localhost:3000';
const SUF = String(Date.now()).slice(-5);
const U1 = `alumna_${SUF}`, U2 = `alumno_${SUF}`;
const SS = process.env.CAPTURAS || '/tmp';
const res = [];
const ok = (n, c, d = '') => { res.push([c ? 'OK ' : 'FALLO', n, d]); console.log(c ? 'OK   ' : 'FALLO', n, d); };
const navegador = await pw.chromium.launch();
const errores = [];

async function registrar(usuario) {
  const ctx = await navegador.newContext({ viewport: { width: 1400, height: 1000 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errores.push(`${usuario}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && !/favicon|401|404/.test(m.text()) && errores.push(`${usuario} consola: ${m.text()}`));
  await p.goto(`${B}/registro`);
  await p.getByTestId('r-usuario').fill(usuario);
  await p.getByTestId('r-email').fill(`${usuario}@ejemplo.test`);
  await p.getByTestId('r-pass').fill('clave1234');
  await p.getByTestId('r-pass2').fill('clave1234');
  await p.getByTestId('r-enviar').click();
  ok(`${usuario}: sin consentimiento edad -> error`, await p.getByText('al menos 14 años').isVisible());
  await p.getByTestId('chk-edad').check(); await p.getByTestId('chk-terminos').check();
  await p.getByTestId('r-enviar').click();
  await p.getByText('Revisa tu correo').waitFor();
  ok(`${usuario}: registro`, true);
  return p;
}

const a = await registrar(U1);
// Simulador
await a.goto(`${B}/simulador?s=BTCUSD`);
await a.getByTestId('tutorial').waitFor({ timeout: 15000 });
ok('tutorial aparece la primera vez', true);
await a.getByTestId('tut-saltar').click();
await a.getByText(/6\.?000,00/).first().waitFor({ timeout: 15000 });
ok('capital inicial 6.000 €', true);
await a.screenshot({ path: `${SS}/simulador.png` });
ok('gráfico presente', await a.getByTestId('grafico').isVisible());

// Compra a mercado de BTC (cripto: 24/7)
await a.getByTestId('btn-compra').click();
await a.getByTestId('prod-contado').click();
await a.getByTestId('tipo-mercado').click();
await a.getByTestId('cantidad').fill('0.01');
await a.getByTestId('preparar-orden').click();
await a.getByTestId('confirmacion').waitFor();
await a.getByTestId('confirmar-orden').click();
await a.getByText(/ejecutad/i).first().waitFor({ timeout: 10000 }).catch(() => {});
const tok = await a.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token')); return JSON.parse(localStorage.getItem(k)).access_token; });
const API = async (ruta, opt = {}) => { const r = await fetch(`${B}/api/${ruta}`, { method: opt.method ?? 'GET', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: opt.body ? JSON.stringify(opt.body) : undefined }); return [r.status, await r.json()]; };
let [, yo] = await API('yo');
ok('posición BTC creada', yo.posiciones.some((p) => p.simbolo === 'BTCUSD' && Number(p.cantidad) === 0.01), JSON.stringify(yo.posiciones.map((p) => [p.simbolo, p.cantidad])));
ok('efectivo descontado', yo.estado.efectivo < 6000, String(yo.estado.efectivo));

// Validaciones de backend
let [s1, e1] = await API('ordenes', { method: 'POST', body: { simbolo: 'BTCUSD', sentido: 'venta', producto: 'contado', tipo: 'mercado', cantidad: 5 } });
ok('venta mayor que posición rechazada', s1 >= 400 || e1.orden?.estado === 'rechazada', `${s1} ${JSON.stringify(e1).slice(0, 140)}`);
[s1, e1] = await API('ordenes', { method: 'POST', body: { simbolo: 'NOEXISTE', sentido: 'compra', producto: 'contado', tipo: 'mercado', cantidad: 1 } });
ok('símbolo inexistente rechazado', s1 >= 400, `${s1} ${e1.error ?? ''}`);
[s1, e1] = await API('ordenes', { method: 'POST', body: { simbolo: 'ETHUSD', sentido: 'compra', producto: 'contado', tipo: 'mercado', cantidad: -1 } });
ok('cantidad negativa rechazada', s1 >= 400, `${s1} ${e1.error ?? ''}`);
[s1] = await fetch(`${B}/api/yo`).then((r) => [r.status]);
ok('API sin sesión -> 401', s1 === 401, String(s1));

// Orden condicional y cancelación
await a.reload(); await a.getByTestId('btn-compra').waitFor();
await a.getByTestId('btn-compra').click(); await a.getByTestId('prod-cfd').click(); await a.getByTestId('tipo-condicional').click();
await a.getByTestId('precio-cond').fill('1000'); await a.getByTestId('cantidad').fill('0.01');
await a.getByTestId('preparar-orden').click(); await a.getByTestId('confirmar-orden').click();
await a.waitForTimeout(1500);
[, yo] = await API('yo');
ok('orden condicional pendiente', yo.pendientes.length === 1, JSON.stringify(yo.pendientes.map((o) => [o.simbolo, o.estado])));
if (yo.pendientes[0]) { const [st] = await API(`ordenes?id=${yo.pendientes[0].id}`, { method: 'DELETE' }); [, yo] = await API('yo'); ok('orden cancelada', st === 200 && yo.pendientes.length === 0); }

// CFD corto en ETH y cierre parcial con stops
[s1, e1] = await API('ordenes', { method: 'POST', body: { simbolo: 'ETHUSD', sentido: 'venta', producto: 'cfd', tipo: 'mercado', cantidad: 0.5 } });
ok('CFD corto ETH', s1 === 200, `${s1} ${JSON.stringify(e1).slice(0, 160)}`);
[, yo] = await API('yo');
const eth = yo.posiciones.find((p) => p.simbolo === 'ETHUSD');
if (eth) {
  [s1, e1] = await API('posiciones/stops', { method: 'POST', body: { id: eth.id, stop_loss: Number(yo.cotizaciones.ETHUSD?.ask ?? 0) * 1.5, stop_profit: null } });
  ok('stop loss fijado', s1 === 200, `${s1} ${JSON.stringify(e1).slice(0, 160)}`);
  [s1, e1] = await API('posiciones/cerrar', { method: 'POST', body: { id: eth.id, cantidad: 0.2 } });
  ok('cierre parcial', s1 === 200, `${s1} ${JSON.stringify(e1).slice(0, 160)}`);
}
for (const r of ['historial', 'evolucion', 'estadisticas', 'diario', 'findix']) {
  await a.goto(`${B}/simulador/${r}`); await a.waitForTimeout(1200);
  ok(`página simulador/${r}`, !(await a.locator('main [role=alert]').count()), (await a.locator('main').innerText()).slice(0, 80).replace(/\n/g, ' '));
}
await a.getByTestId('ia-errores').click();
ok('FindiX análisis local', await a.getByTestId('informe').isVisible());
await a.screenshot({ path: `${SS}/findix.png` });
await a.goto(`${B}/simulador/diario`);
[s1] = await API('diario', { method: 'POST', body: { texto: 'Entré por practicar el tamaño de posición.', emocion: 'calma' } });
ok('entrada de diario', s1 === 200);

// Retos
await a.goto(`${B}/retos`); await a.waitForLoadState('networkidle'); await a.getByText(/Aún no participas|Creador/).first().waitFor();
await a.locator('form[data-testid="crear-reto"] input').first().fill('Reto de prueba');
await a.locator('form[data-testid="crear-reto"] button').click();
await a.getByText('Reto «Reto de prueba» creado').waitFor({ timeout: 8000 }).catch(async (e) => { console.log('FORM:', await a.locator('main').innerText()); await a.screenshot({ path: SS + '/fallo-reto.png' }); throw e; });
ok('reto creado desde la UI', true);
const [, mis] = await API('retos');
const codigo = mis.retos[0]?.codigo;
// Segunda usuaria se une
const b = await registrar(U2);
await b.goto(`${B}/retos/${codigo}`);
await b.getByTestId('unirse').click();
await b.getByText('Te has unido').waitFor();
ok('segundo usuario se une al reto', true);
await b.screenshot({ path: `${SS}/reto.png` });
const [, det] = await API(`retos/${codigo}`);
ok('ranking del reto con 2', det.ranking.length === 2, JSON.stringify(det.ranking));
// notificación al creador
const [, nots] = await API('notificaciones');
ok('notificación al creador', nots.notificaciones.some((n) => n.texto.includes(U2)));
await a.goto(`${B}/notificaciones`); await a.getByTestId('marcar-leidas').click(); await a.waitForTimeout(800);
const [, nots2] = await API('notificaciones');
ok('notificaciones marcadas leídas', nots2.notificaciones.every((n) => n.leida));
// invitar contacto (ya son contactos por el reto)
await a.goto(`${B}/retos/${codigo}`); await a.locator('select').selectOption(U2); await a.getByRole('button', { name: 'Invitar' }).click();
await a.getByText('Invitación enviada').waitFor(); ok('invitar contacto', true);

// Comunidad
await a.goto(`${B}/comunidad`); await a.getByTestId('muro').waitFor(); ok('Tu Rincón con operaciones', (await a.getByTestId('muro').locator('li').count()) > 0);
await a.getByTestId('tab-inversores').click(); await a.getByText(U2).first().waitFor(); ok('lista de inversores', true);
await a.getByTestId('tab-contactos').click(); await a.getByText(U2).first().waitFor(); ok('contacto automático por reto', true);
await b.goto(`${B}/inversor/${U1}`); await b.getByText('Últimas operaciones visibles').waitFor();
ok('perfil público con operaciones', (await b.locator('table tbody tr').count()) > 0);
// Privacidad: nadie
await a.goto(`${B}/cuenta`); await a.getByTestId('privacidad-ops').selectOption('nadie'); await a.getByRole('button', { name: 'Guardar privacidad' }).click();
await a.getByText('Cambios guardados').first().waitFor();
await b.reload(); await b.getByText('Últimas operaciones visibles').waitFor();
ok('privacidad nadie oculta operaciones', (await b.getByText('No hay operaciones visibles').count()) === 1);

// Foros
await b.goto(`${B}/valor/BTCUSD`); await b.waitForTimeout(1500);
await b.screenshot({ path: `${SS}/valor.png` });
const [sf, mf] = await fetch(`${B}/api/foros`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}` }, body: JSON.stringify({ simbolo: 'BTCUSD', texto: 'Practico con stops amplios en cripto.' }) }).then(async (r) => [r.status, await r.json()]);
ok('mensaje en foro', sf === 200, JSON.stringify(mf).slice(0, 120));

// Ranking, mercados, aprende, legal (sin sesión)
const anon = await (await navegador.newContext()).newPage();
anon.on('pageerror', (e) => errores.push(`anon: ${e.message}`));
for (const r of ['/', '/mercados', '/ranking', '/aprende', '/foros', '/legal/privacidad', '/legal/aviso-legal', '/legal/condiciones', '/legal/cookies', '/valor/IBX']) {
  const resp = await anon.goto(`${B}${r}`); await anon.waitForTimeout(600);
  ok(`público ${r}`, resp.status() === 200, String(resp.status()));
}
await anon.goto(`${B}/`); await anon.screenshot({ path: `${SS}/inicio.png`, fullPage: true });
await anon.goto(`${B}/cuenta`); ok('cuenta sin sesión pide entrar', await anon.getByText('Tienes que abrir una sesión').isVisible());

// Cuenta: capital, exportar, reset, eliminar
[s1] = await API('cuenta/capital', { method: 'POST', body: { importe: 1000 } }); [, yo] = await API('yo');
ok('añadir capital', s1 === 200 && Number(yo.estado.depositos) === 7000, String(yo.estado.depositos));
await a.goto(`${B}/cuenta`);
const [descarga] = await Promise.all([a.waitForEvent('download'), a.getByTestId('exportar').click()]);
ok('exportar datos JSON', descarga.suggestedFilename().endsWith('.json'), descarga.suggestedFilename());
await a.screenshot({ path: `${SS}/cuenta.png`, fullPage: true });
const [, ex] = await API('cuenta/exportar');
ok('export contiene consentimientos', Array.isArray(ex.consentimientos) && ex.consentimientos.length >= 3, String(ex.consentimientos?.length));
// cron
const cr = await fetch(`${B}/api/cron`, { headers: { Authorization: 'Bearer prueba' } }); ok('cron autenticado', cr.status === 200, String(cr.status));
const cr2 = await fetch(`${B}/api/cron`); ok('cron sin clave rechazado', cr2.status === 401 || cr2.status === 403, String(cr2.status));
// eliminar alumno_dos desde UI
await b.goto(`${B}/cuenta`); await b.locator('input').last().fill('ELIMINAR'); await b.getByTestId('eliminar-cuenta').click();
await b.waitForURL(`${B}/`, { timeout: 10000 }).catch(() => {});
const [, invs] = await API('inversores?q=${U2}');
ok('cuenta eliminada y sus datos borrados', invs.inversores.length === 0, JSON.stringify(invs));

// Móvil
const m = await (await navegador.newContext({ ...pw.devices['iPhone 13'] })).newPage();
await m.goto(`${B}/`); await m.screenshot({ path: `${SS}/movil.png` });
const ancho = await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
ok('móvil sin desbordamiento horizontal', ancho);

console.log('\nErrores de página/consola:', errores.length ? errores : 'ninguno');
console.log(`\n${res.filter((r) => r[0] === 'OK ').length}/${res.length} comprobaciones OK`);
await navegador.close();
