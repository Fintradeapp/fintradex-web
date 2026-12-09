'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api, ErrorApi } from '@/lib/cliente/api';

const ASUNTOS: [string, string][] = [['general', 'Consulta general'], ['pack', 'Pack de materiales'], ['contenido', 'Avisar de un contenido'], ['error', 'Error en la web'], ['privacidad', 'Privacidad y mis datos']];

export default function FormularioContacto() {
  const [f, setF] = useState({ nombre: '', email: '', asunto: 'general', mensaje: '', acepto: false, web: '' });
  const [estado, setEstado] = useState<'' | 'enviando' | 'ok'>('');
  const [error, setError] = useState('');
  const cambia = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF({ ...f, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value });
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault(); setEstado('enviando'); setError('');
    try { await api('contacto', { method: 'POST', body: f }); setEstado('ok'); }
    catch (er) { setError(er instanceof ErrorApi ? er.message : 'No se ha podido enviar. Inténtalo de nuevo.'); setEstado(''); }
  };
  if (estado === 'ok') return <p className="rounded-lg border border-sube/40 bg-green-50 px-3 py-2 text-sm text-sube" role="status" data-testid="contacto-ok">Mensaje recibido. Te responderemos al correo que has indicado en un plazo máximo de un mes, normalmente mucho antes.</p>;
  const campo = 'mt-1 w-full rounded-lg border border-linea px-3 py-2 text-sm';
  return (
    <form onSubmit={enviar} className="space-y-3" data-testid="contacto-form">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-semibold">Nombre<input className={campo} value={f.nombre} onChange={cambia('nombre')} required maxLength={80} autoComplete="name" /></label>
        <label className="text-sm font-semibold">Correo electrónico<input className={campo} type="email" value={f.email} onChange={cambia('email')} required maxLength={200} autoComplete="email" /></label>
      </div>
      <label className="block text-sm font-semibold">Asunto
        <select className={campo} value={f.asunto} onChange={cambia('asunto')}>{ASUNTOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
      </label>
      <label className="block text-sm font-semibold">Mensaje<textarea className={`${campo} min-h-32`} value={f.mensaje} onChange={cambia('mensaje')} required minLength={10} maxLength={3000} /></label>
      <input type="text" name="web" value={f.web} onChange={cambia('web')} tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1" checked={f.acepto} onChange={cambia('acepto')} data-testid="contacto-acepto" />
        <span>He leído la <Link className="enlace" href="/legal/privacidad">política de privacidad</Link> y acepto que usemos estos datos solo para responder a mi mensaje.</span>
      </label>
      <button type="submit" className="boton-oro" disabled={estado === 'enviando' || !f.acepto} data-testid="contacto-enviar">{estado === 'enviando' ? 'Enviando…' : 'Enviar mensaje'}</button>
      {error && <p className="text-sm text-baja" role="alert">{error}</p>}
    </form>
  );
}
