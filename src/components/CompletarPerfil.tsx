'use client';
import { useState } from 'react';
import { api } from '@/lib/cliente/api';
import { PAISES, validarUsuario } from '@/lib/paises';
import { useSesion } from './Sesion';
import Consentimientos from './Consentimientos';
import { Aviso } from './ui';
import BarraCapital, { CAPITAL_DEFECTO, type Moneda } from './BarraCapital';

export default function CompletarPerfil() {
  const { recargar, errorYo, sesion } = useSesion();
  const meta = (sesion?.user.user_metadata ?? {}) as Record<string, string>;
  const [usuario, setUsuario] = useState(meta.usuario ?? '');
  const [pais, setPais] = useState(meta.pais ?? 'España');
  const [c, setC] = useState({ edad: false, terminos: false, comunicaciones: false });
  const [k, setK] = useState<{ capital: number; moneda: Moneda }>({ capital: Number(meta.capital) || CAPITAL_DEFECTO, moneda: meta.divisa === 'USD' ? 'USD' : 'EUR' });
  const [error, setError] = useState(errorYo?.codigo === 'usuario_ocupado' ? errorYo.mensaje : '');
  const [enviando, setEnviando] = useState(false);
  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const eu = validarUsuario(usuario); if (eu) return setError(eu);
    if (!c.edad || !c.terminos) return setError('Debes confirmar tu edad y aceptar las condiciones y la política de privacidad.');
    setEnviando(true); setError('');
    try { await api('yo/iniciar', { method: 'POST', body: { usuario, pais, nombre: meta.nombre ?? '', edad_14: c.edad, terminos: c.terminos, comunicaciones: c.comunicaciones, capital: k.capital, divisa: k.moneda } }); await recargar(); }
    catch (x: any) { setError(x.message); } finally { setEnviando(false); }
  };
  return (
    <form onSubmit={enviar} className="tarjeta mx-auto max-w-lg space-y-3">
      <h2 className="subtitulo">Completa tu perfil de inversor</h2>
      <p className="text-sm text-texto-2">Elige tu nombre de usuario público y con cuánto dinero virtual quieres empezar.</p>
      <div><label className="etiqueta" htmlFor="cp-usuario">Nombre de usuario</label><input id="cp-usuario" className="campo" value={usuario} onChange={(e) => setUsuario(e.target.value)} /></div>
      <div><label className="etiqueta" htmlFor="cp-pais">País</label><select id="cp-pais" className="campo" value={pais} onChange={(e) => setPais(e.target.value)}>{PAISES.map((p) => <option key={p}>{p}</option>)}</select></div>
      <BarraCapital capital={k.capital} moneda={k.moneda} cambiar={(capital, moneda) => setK({ capital, moneda })} id="cp-capital" />
      <Consentimientos v={c} cambiar={setC} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      <button className="boton-primario w-full" disabled={enviando}>{enviando ? 'Guardando…' : 'Empezar a invertir'}</button>
    </form>
  );
}
