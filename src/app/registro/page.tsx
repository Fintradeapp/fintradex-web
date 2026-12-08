'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase, errorAuth, urlSitio } from '@/lib/cliente/supabase';
import { PAISES, validarPassword, validarUsuario } from '@/lib/paises';
import { VERSION_LEGAL } from '@/lib/legal';
import Consentimientos from '@/components/Consentimientos';
import { Aviso } from '@/components/ui';
import Mascota from '@/components/Mascota';
import AccesoSocial from '@/components/AccesoSocial';
import BarraCapital, { CAPITAL_DEFECTO, type Moneda } from '@/components/BarraCapital';

function ReenviarAlta({ email }: { email: string }) {
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const reenviar = async () => {
    setEnviando(true);
    const { error } = await supabase().auth.resend({ type: 'signup', email, options: { emailRedirectTo: urlSitio('/auth/confirmado') } });
    setEnviando(false);
    setMsg(error ? { ok: false, t: errorAuth(error) } : { ok: true, t: 'Te hemos enviado otro correo de activación.' });
  };
  return (
    <div className="mt-3 space-y-2">
      <button type="button" className="boton" onClick={reenviar} disabled={enviando} data-testid="r-reenviar">{enviando ? 'Enviando…' : 'Reenviar el correo'}</button>
      {msg && <Aviso tipo={msg.ok ? 'ok' : 'error'}>{msg.t}</Aviso>}
    </div>
  );
}

export default function Registro() {
  const [f, setF] = useState({ usuario: '', nombre: '', email: '', pais: 'España', pass: '', pass2: '' });
  const [c, setC] = useState({ edad: false, terminos: false, comunicaciones: false });
  const [k, setK] = useState<{ capital: number; moneda: Moneda }>({ capital: CAPITAL_DEFECTO, moneda: 'EUR' });
  const [ver, setVer] = useState(false);
  const [libre, setLibre] = useState<null | { libre: boolean; motivo?: string }>(null);
  const [error, setError] = useState('');
  const [hecho, setHecho] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (!f.usuario) { setLibre(null); return; }
    const t = setTimeout(() => fetch(`/api/usuario-libre?u=${encodeURIComponent(f.usuario)}`).then((r) => r.json()).then(setLibre).catch(() => setLibre(null)), 400);
    return () => clearTimeout(t);
  }, [f.usuario]);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setError('');
    const err = validarUsuario(f.usuario) ?? (libre && !libre.libre ? 'Ese nombre de usuario ya existe. Elige otro.' : null)
      ?? (!/^\S+@\S+\.\S+$/.test(f.email) ? 'Introduce un correo electrónico válido.' : null)
      ?? validarPassword(f.pass) ?? (f.pass !== f.pass2 ? 'Las contraseñas no coinciden.' : null)
      ?? (!c.edad ? 'Debes tener al menos 14 años para registrarte.' : null)
      ?? (!c.terminos ? 'Debes aceptar las condiciones de uso y la política de privacidad.' : null);
    if (err) return setError(err);
    setEnviando(true);
    const consentimientos = [
      { tipo: 'edad_14', version: VERSION_LEGAL, aceptado: true }, { tipo: 'terminos', version: VERSION_LEGAL, aceptado: true },
      { tipo: 'privacidad', version: VERSION_LEGAL, aceptado: true }, { tipo: 'comunicaciones', version: VERSION_LEGAL, aceptado: c.comunicaciones },
    ];
    const { data, error: e2 } = await supabase().auth.signUp({
      email: f.email.trim(), password: f.pass,
      options: { emailRedirectTo: urlSitio('/auth/confirmado'), data: { usuario: f.usuario, nombre: f.nombre.trim(), pais: f.pais, consentimientos, capital: k.capital, divisa: k.moneda } },
    });
    setEnviando(false);
    if (e2) return setError(errorAuth(e2));
    // Si el correo ya está registrado, Supabase responde «bien» pero sin identidades y no envía ningún correo.
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      return setError('Ya existe una cuenta con ese correo. Entra con tu contraseña o, si la has olvidado, recupérala.');
    }
    setHecho(true);
  };

  if (hecho) return (
    <div className="tarjeta mx-auto mt-8 max-w-lg text-center">
      <Mascota tam={90} animo="feliz" />
      <h1 className="subtitulo mt-2">Revisa tu correo</h1>
      <p className="mt-2 text-sm">Te hemos enviado un correo a <strong>{f.email}</strong> con el enlace de activación de cuenta. Pulsa el enlace para activarla y después <Link href="/entrar" className="enlace">entra</Link>.</p>
      <p className="mt-2 text-xs text-texto-2">Si no lo ves en unos minutos, mira en la carpeta de spam o pide otro.</p>
      <ReenviarAlta email={f.email.trim()} />
    </div>
  );

  return (
    <div className="mx-auto mt-6 grid max-w-4xl gap-6 md:grid-cols-2">
      <section className="rounded-xl bg-marino p-6 text-white">
        <h1 className="text-2xl font-bold">Regístrate y aprende a invertir en bolsa gratis</h1>
        <ul className="mt-4 space-y-2 text-sm text-white/90">
          <li>✔ Tú eliges tu capital: <strong className="text-oro">de 500 a 100.000 € o $ virtuales</strong></li>
          <li>✔ Acciones, índices, divisas, materias primas y criptomonedas (precios simulados)</li>
          <li>✔ Órdenes condicionales, stop loss, stop profit y CFD</li>
          <li>✔ Retos contra tus amigos con ranking privado</li>
          <li>✔ FindiX AI, tu tutor robot que revisa tu forma de operar</li>
        </ul>
        <p className="mt-6 text-xs text-white/70">Dinero virtual. No se piden datos bancarios. Edad mínima: 14 años.</p>
      </section>
      <form onSubmit={enviar} className="tarjeta space-y-3" noValidate>
        <AccesoSocial />
        <div>
          <label className="etiqueta" htmlFor="r-usuario">Nombre de usuario (público)</label>
          <input id="r-usuario" className="campo" value={f.usuario} onChange={set('usuario')} autoComplete="username" data-testid="r-usuario" />
          {libre && <p className={`mt-1 text-xs ${libre.libre ? 'text-sube' : 'text-baja'}`}>{libre.libre ? 'Disponible' : libre.motivo ?? 'Ese nombre de usuario ya existe. Elige otro.'}</p>}
        </div>
        <div><label className="etiqueta" htmlFor="r-nombre">Nombre completo (opcional, no se publica)</label><input id="r-nombre" className="campo" value={f.nombre} onChange={set('nombre')} autoComplete="name" maxLength={64} /></div>
        <div><label className="etiqueta" htmlFor="r-email">Correo electrónico</label><input id="r-email" type="email" className="campo" value={f.email} onChange={set('email')} autoComplete="email" data-testid="r-email" /><p className="mt-1 text-xs text-texto-2">Tu correo estará protegido y no se compartirá.</p></div>
        <div><label className="etiqueta" htmlFor="r-pais">País</label><select id="r-pais" className="campo" value={f.pais} onChange={set('pais')}>{PAISES.map((p) => <option key={p}>{p}</option>)}</select></div>
        <div>
          <label className="etiqueta" htmlFor="r-pass">Contraseña</label>
          <div className="flex gap-2"><input id="r-pass" type={ver ? 'text' : 'password'} className="campo" value={f.pass} onChange={set('pass')} autoComplete="new-password" data-testid="r-pass" /><button type="button" className="boton" onClick={() => setVer((v) => !v)}>{ver ? 'Ocultar' : 'Ver'}</button></div>
          <p className="mt-1 text-xs text-texto-2">Mínimo 8 caracteres con letras y números. No uses la de tu banco o bróker.</p>
        </div>
        <div><label className="etiqueta" htmlFor="r-pass2">Repite contraseña</label><input id="r-pass2" type={ver ? 'text' : 'password'} className="campo" value={f.pass2} onChange={set('pass2')} autoComplete="new-password" data-testid="r-pass2" /></div>
        <BarraCapital capital={k.capital} moneda={k.moneda} cambiar={(capital, moneda) => setK({ capital, moneda })} id="r-capital" />
        <Consentimientos v={c} cambiar={setC} />
        {error && <Aviso tipo="error">{error}</Aviso>}
        <button className="boton-primario w-full" disabled={enviando} data-testid="r-enviar">{enviando ? 'Creando cuenta…' : 'Crear cuenta'}</button>
        <p className="text-center text-sm">¿Ya tienes cuenta? <Link href="/entrar" className="enlace">Entra</Link></p>
      </form>
    </div>
  );
}
