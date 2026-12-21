'use client';
// Partes protegidas de los materiales. Las secciones de muestra, para usuarios registrados;
// el resto del texto, la biblioteca completa de prompts y los PDF, solo con acceso de compra.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useSesion } from './Sesion';
import { api, ErrorApi } from '@/lib/cliente/api';
import { supabase } from '@/lib/cliente/supabase';
import { esMuestra, MATERIAL, MUESTRA, textoSinAcceso, type Categoria, type CategoriaResumen, type IdLibro, type Libro } from '@/lib/materiales';
import BibliotecaPrompts from './BibliotecaPrompts';
import { VENTA } from '@/lib/venta';
import { BotonCompraLibro } from './Pack';

/** Invitación a registrarse para leer una sección de muestra. */
export function SoloRegistrados({ que = 'Esta sección de muestra' }: { que?: string }) {
  return (
    <div className="rounded-sm border border-oro bg-white p-6 text-center sm:p-10" data-testid="solo-registrados">
      <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro-oscuro">Muestra gratuita para usuarios registrados</p>
      <p className="mx-auto mt-3 max-w-md text-marino">{que} se puede leer con una cuenta gratuita de FintradeX, que te da también el simulador con dinero virtual.</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <Link href="/registro" className="boton-oro">Regístrate gratis</Link>
        <Link href="/entrar" className="boton-primario">Entra</Link>
      </div>
    </div>
  );
}

/** Aviso para quien no tiene acceso de compra: lleva a las muestras, al simulador y a la página del pack. */
export function SoloCompradores({ material }: { material: Libro['id'] }) {
  const libro: IdLibro = material === 'prompts' ? 'ebook' : material;
  return (
    <div className="rounded-sm border border-oro bg-white p-6 text-center sm:p-10" data-testid="solo-compradores">
      <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro-oscuro">Incluido en el pack de materiales</p>
      <p className="mx-auto mt-3 max-w-md text-marino">{textoSinAcceso(material)}</p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        {material !== 'prompts' && <Link href={`/aprende/${libro}/${MUESTRA[libro].at(-1)}`} className="boton-oro">Leer una muestra</Link>}
        <Link href="/simulador" className="boton-primario">Ir al simulador</Link>
        <Link href="/pack" className="boton">{VENTA.abierta ? `Comprar el pack · ${VENTA.precio}` : 'Lista de espera'}</Link>
        <BotonCompraLibro id={material} titulo={MATERIAL[material].titulo} className="boton" />
      </div>
    </div>
  );
}

function Esqueleto() {
  return <div className="space-y-3 rounded-sm border border-linea bg-white px-4 py-6 sm:px-10 sm:py-10" aria-busy="true" aria-label="Cargando"><div className="h-6 w-2/3 animate-pulse rounded bg-niebla" />{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-3 animate-pulse rounded bg-niebla" />)}</div>;
}

function Fallo({ texto, reintentar }: { texto: string; reintentar: () => void }) {
  return <div className="rounded-sm border border-linea bg-white p-6 text-center"><p className="text-sm">{texto}</p><button type="button" className="boton mt-3" onClick={reintentar}>Reintentar</button></div>;
}

type Estado<T> = { tipo: 'cargando' } | { tipo: 'sin_acceso' } | { tipo: 'sin_compra' } | { tipo: 'error'; texto: string } | { tipo: 'ok'; datos: T };
/** Pide a la API un material protegido cuando hay sesión. */
function useMaterial<T>(ruta: string): [Estado<T>, () => void] {
  const { sesion, cargando } = useSesion();
  const [e, setE] = useState<Estado<T>>({ tipo: 'cargando' });
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    if (cargando) return;
    let vivo = true;
    if (!sesion) { Promise.resolve().then(() => vivo && setE({ tipo: 'sin_acceso' })); return () => { vivo = false; }; }
    Promise.resolve().then(() => vivo && setE({ tipo: 'cargando' }));
    api<T>(ruta).then((d) => vivo && setE({ tipo: 'ok', datos: d }), (er: ErrorApi) => {
      if (!vivo) return;
      setE(er.estado === 401 ? { tipo: 'sin_acceso' } : er.estado === 403 ? { tipo: 'sin_compra' } : { tipo: 'error', texto: er.message });
    });
    return () => { vivo = false; };
  }, [ruta, sesion, cargando, vuelta]);
  return [e, useCallback(() => setVuelta((v) => v + 1), [])];
}

export function TextoSeccion({ libro, seccion }: { libro: IdLibro; seccion: string }) {
  const [e, reintentar] = useMaterial<{ html: string }>(`lectura/${libro}/${seccion}`);
  useEffect(() => {
    // Con el texto ya cargado, ir al ancla de la URL si la hay (p. ej. #ej3).
    if (e.tipo !== 'ok' || !location.hash) return;
    document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  }, [e]);
  if (e.tipo === 'cargando') return <Esqueleto />;
  if (e.tipo === 'sin_acceso') return esMuestra(libro, seccion) ? <SoloRegistrados /> : <SoloCompradores material={libro} />;
  if (e.tipo === 'sin_compra') return <SoloCompradores material={libro} />;
  if (e.tipo === 'error') return <Fallo texto={e.texto} reintentar={reintentar} />;
  return <article className={`libro libro-${libro} rounded-sm border border-linea bg-white px-4 py-6 sm:px-10 sm:py-10`} data-testid="lectura" dangerouslySetInnerHTML={{ __html: e.datos.html }} />;
}

export function PromptsCompletos({ resumen }: { resumen: CategoriaResumen[] }) {
  const [e, reintentar] = useMaterial<{ categorias: Categoria[] }>('lectura/prompts');
  if (e.tipo === 'cargando') return <Esqueleto />;
  if (e.tipo === 'error') return <Fallo texto={e.texto} reintentar={reintentar} />;
  if (e.tipo === 'sin_acceso' || e.tipo === 'sin_compra') return <div className="space-y-5"><SoloCompradores material="prompts" /><BibliotecaPrompts categorias={resumen} /></div>;
  return <BibliotecaPrompts categorias={e.datos.categorias} />;
}

/** ¿Tiene el usuario acceso de compra a este material (por el pack o comprado suelto)? 'no' también sin sesión. */
export function useAccesoMateriales(material: Libro['id']): 'cargando' | 'si' | 'no' {
  const { sesion, cargando } = useSesion();
  const [a, setA] = useState<'cargando' | 'si' | 'no'>('cargando');
  useEffect(() => {
    if (cargando) return;
    let vivo = true;
    if (!sesion) { Promise.resolve().then(() => vivo && setA('no')); return () => { vivo = false; }; }
    api<{ materiales?: string[] }>('lectura/acceso').then((r) => vivo && setA(r.materiales?.includes(material) ? 'si' : 'no'), () => vivo && setA('no'));
    return () => { vivo = false; };
  }, [sesion, cargando, material]);
  return a;
}

/** Descarga del PDF: botón solo con acceso de compra; sin él, una etiqueta (no un botón que no hace nada). */
export function BotonPdf({ material, className = 'boton', texto = 'Descargar PDF' }: { material: Libro; className?: string; texto?: string }) {
  const acceso = useAccesoMateriales(material.id);
  const [estado, setEstado] = useState<'' | 'bajando' | 'error'>('');
  if (acceso === 'cargando') return null;
  if (acceso === 'no') return <span className="inline-flex items-center self-center rounded-full border border-current px-2.5 py-0.5 text-xs opacity-80" title={textoSinAcceso(material.id)} data-testid={`pdf-bloqueado-${material.id}`}>🔒 PDF de pago</span>;
  const bajar = async () => {
    setEstado('bajando');
    try {
      const { data } = await supabase().auth.getSession();
      const r = await fetch(`/api/descargas/${material.id}`, { headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` }, cache: 'no-store' });
      if (!r.ok) throw new Error();
      const url = URL.createObjectURL(await r.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: material.pdf });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setEstado('');
    } catch { setEstado('error'); }
  };
  return (
    <span className="inline-flex flex-col">
      <button type="button" className={className} onClick={bajar} disabled={estado === 'bajando'} data-testid={`pdf-${material.id}`}>{estado === 'bajando' ? 'Preparando PDF…' : texto}</button>
      {estado === 'error' && <span className="mt-1 rounded bg-white px-2 py-0.5 text-xs text-red-700" role="alert">No se ha podido descargar. Reinténtalo.</span>}
    </span>
  );
}
