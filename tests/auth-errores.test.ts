// Mensajes de error de Supabase Auth en español, sobre todo los límites de envío de correos.
import { describe, expect, it } from 'vitest';
import { errorAuth } from '@/lib/cliente/supabase';

describe('errorAuth', () => {
  it('límite por dirección: indica los segundos', () => {
    expect(errorAuth({ code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 42 seconds.' })).toMatch(/en 42 segundos/);
  });
  it('límite global: mensaje genérico sin cifras inventadas', () => {
    expect(errorAuth({ code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' })).toMatch(/no podemos enviar más correos/);
  });
  it('cuenta sin activar', () => expect(errorAuth({ code: 'email_not_confirmed' })).toMatch(/no está activada/));
});

import { segundosError, textoBoton } from '@/lib/cliente/reenvio';
describe('reenvío del correo', () => {
  it('lee los segundos de espera de Supabase', () => {
    expect(segundosError('For security purposes, you can only request this after 37 seconds.')).toBe(37);
    expect(segundosError('email rate limit exceeded')).toBeNull();
  });
  it('el botón muestra la cuenta atrás', () => {
    expect(textoBoton(42, false)).toBe('Reenviar el correo (42 s)');
    expect(textoBoton(0, false)).toBe('Reenviar el correo');
    expect(textoBoton(0, true)).toBe('Enviando…');
  });
});
