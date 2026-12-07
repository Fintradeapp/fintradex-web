'use client';
import Link from 'next/link';
import { useState } from 'react';
import { api } from '@/lib/cliente/api';
import { hace } from '@/lib/cliente/formato';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { useSesion } from './Sesion';
import { Aviso, Cargando } from './ui';

interface Msg { id: number; simbolo: string; usuario: string; padre_id: number | null; texto: string; creado: string; editado: string | null }

function Mensaje({ m, respuestas, recargar, conValor }: { m: Msg; respuestas: Msg[]; recargar: () => void; conValor?: boolean }) {
  const { yo, sesion } = useSesion();
  const [modo, setModo] = useState<'' | 'responder' | 'editar' | 'denunciar'>('');
  const [texto, setTexto] = useState(''); const [error, setError] = useState(''); const [aviso, setAviso] = useState('');
  const mio = yo?.perfil?.usuario === m.usuario;
  const accion = async (f: () => Promise<any>, ok = '') => { setError(''); try { await f(); setModo(''); setTexto(''); if (ok) setAviso(ok); recargar(); } catch (e: any) { setError(e.message); } };
  return (
    <li className="border-b border-linea py-3" data-testid="mensaje">
      <div className="flex flex-wrap items-baseline gap-2 text-xs text-texto-2"><Link href={`/inversor/${m.usuario}`} className="font-bold text-marino hover:underline">{m.usuario}</Link><span>{hace(m.creado)}</span>{m.editado && <span>(editado)</span>}{conValor && <>· Mensaje en el foro de <Link href={`/valor/${m.simbolo}#foro`} className="enlace">{m.simbolo}</Link></>}</div>
      <p className="mt-1 whitespace-pre-wrap text-sm">{m.texto}</p>
      {sesion && (
        <div className="mt-1 flex gap-3 text-xs font-semibold text-marino-3">
          {!m.padre_id && <button onClick={() => { setModo('responder'); setTexto(''); }}>Contestar</button>}
          {mio && <button onClick={() => { setModo('editar'); setTexto(m.texto); }}>Editar</button>}
          {mio && <button onClick={() => confirm('¿Borrar este mensaje?') && accion(() => api(`foros/${m.id}`, { method: 'DELETE' }))}>Borrar</button>}
          {!mio && <button onClick={() => setModo('denunciar')}>Denunciar</button>}
        </div>
      )}
      {modo === 'denunciar' && (
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          <span>Solicitar la eliminación de este mensaje:</span>
          {['Spam o fuera de tema', 'Insultos o acoso', 'Datos falsos sobre personas o empresas', 'Datos personales'].map((x) => <button key={x} className="chip" onClick={() => accion(() => api(`foros/${m.id}/denunciar`, { method: 'POST', body: { motivo: x } }), 'Tu denuncia ha sido contabilizada. Cuando se acumulen varias, el mensaje se ocultará.')}>{x}</button>)}
          <button className="chip" onClick={() => setModo('')}>Cancelar</button>
        </div>
      )}
      {(modo === 'responder' || modo === 'editar') && (
        <div className="mt-2 space-y-2">
          <textarea className="campo" rows={3} maxLength={2000} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Texto del mensaje" />
          <div className="flex gap-2">
            <button className="boton-primario" onClick={() => accion(() => modo === 'editar' ? api(`foros/${m.id}`, { method: 'PATCH', body: { texto } }) : api('foros', { method: 'POST', body: { simbolo: m.simbolo, texto, padre_id: m.id } }))}>{modo === 'editar' ? 'Guardar' : 'Enviar respuesta'}</button>
            <button className="boton" onClick={() => setModo('')}>Cancelar</button>
          </div>
        </div>
      )}
      {error && <Aviso tipo="error">{error}</Aviso>}
      {aviso && <Aviso tipo="ok">{aviso}</Aviso>}
      {respuestas.length > 0 && <ul className="ml-6 mt-2 border-l-2 border-oro pl-3">{respuestas.map((r) => <Mensaje key={r.id} m={r} respuestas={[]} recargar={recargar} />)}</ul>}
    </li>
  );
}

export default function Foro({ simbolo }: { simbolo?: string }) {
  const { sesion } = useSesion();
  const { datos, cargando, recargar } = usarDatos<{ mensajes: Msg[] }>(`foros${simbolo ? `?s=${simbolo}` : ''}`, 60000);
  const [texto, setTexto] = useState(''); const [error, setError] = useState('');
  const publicar = async () => { setError(''); try { await api('foros', { method: 'POST', body: { simbolo, texto } }); setTexto(''); recargar(); } catch (e: any) { setError(e.message); } };
  const lista = datos?.mensajes ?? [];
  const raiz = simbolo ? lista.filter((m) => !m.padre_id) : lista;
  return (
    <div>
      {simbolo && (sesion ? (
        <div className="mb-3 space-y-2">
          <textarea className="campo" rows={3} maxLength={2000} placeholder={`¿Qué opinas de ${simbolo}? Recuerda: no es asesoramiento financiero.`} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Escribe tu opinión" data-testid="foro-texto" />
          <button className="boton-primario" onClick={publicar} disabled={!texto.trim()} data-testid="foro-publicar">Publicar opinión</button>
          {error && <Aviso tipo="error">{error}</Aviso>}
        </div>
      ) : <p className="mb-3 text-sm"><Link href="/entrar" className="enlace">Entra</Link> para opinar sobre este valor.</p>)}
      {cargando ? <Cargando /> : raiz.length ? (
        <ul>{raiz.map((m) => <Mensaje key={m.id} m={m} conValor={!simbolo} respuestas={simbolo ? lista.filter((r) => r.padre_id === m.id).reverse() : []} recargar={recargar} />)}</ul>
      ) : <p className="text-sm text-texto-2">Todavía no hay mensajes. ¡Sé el primero en opinar!</p>}
      <p className="mt-3 text-xs text-texto-2">Las opiniones son de los usuarios y no son recomendaciones de inversión. Los mensajes que reciben varias denuncias se ocultan.</p>
    </div>
  );
}
