'use client';
// Página de inicio: igual para usuarios con y sin sesión (solo cambian los botones).
// Muestra lo que se consigue gratis con una cuenta y, tras la cabecera, las portadas de los materiales (sin precios).
import { VENTA } from '@/lib/venta';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSesion } from '@/components/Sesion';
import BannerMateriales from '@/components/BannerMateriales';
import HeroScroll from '@/components/HeroScroll';
import { Fase } from '@/components/FaseCine';
import { IlusSimulador, IlusFormacion, IlusRetos, IlusRadar, IlusIA, IlusComunidad, IlusMercadoReal } from '@/components/Ilustraciones';

type Bloque = { id: string; eti: string; titulo: string; texto: string; puntos: string[]; ilus: ReactNode; enlace: string; accion: string };

const BLOQUES: Bloque[] = [
  { id: 'simulador', eti: 'Simulador', titulo: 'Practica con dinero virtual', ilus: <IlusSimulador />, enlace: '/simulador', accion: 'Abrir el simulador',
    texto: 'Elige tu capital de práctica, de 500 a 100.000 € o $, y opera como en una plataforma real sin arriesgar nada.',
    puntos: ['Acciones de 12 mercados, índices, divisas, materias primas y criptomonedas', 'Órdenes condicionales, stop loss y stop profit', 'Estadísticas de tu cartera: acierto, caída máxima y evolución'] },
  { id: 'aprende', eti: 'Formación', titulo: 'Aprende con método', ilus: <IlusFormacion />, enlace: '/aprende', accion: 'Ir a Aprende',
    texto: 'Capítulos de muestra de nuestros ebooks, del curso de Claude y de los casos prácticos, una guía rápida del simulador y un glosario.',
    puntos: ['Capítulos de muestra para leer en la web', 'PDF gratis: checklist de 10 puntos y plantilla de diario', 'Glosario con los términos básicos'] },
  { id: 'retos', eti: 'Retos', titulo: 'Compite con tus amigos', ilus: <IlusRetos />, enlace: '/retos', accion: 'Ver los retos',
    texto: 'Crea un reto con fechas, invita a tus amigos o a tu clase y seguid la competición en un ranking privado.',
    puntos: ['Gana quien más hace crecer su cartera en porcentaje', 'Ranking general de todos los usuarios', 'Las comisiones no cuentan: el juego es justo'] },
  { id: 'ia', eti: 'FindiX AI', titulo: 'Un asistente que revisa tu forma de operar', ilus: <IlusIA />, enlace: '/simulador/findix', accion: 'Probar FindiX AI',
    texto: 'FindiX AI analiza tus operaciones virtuales y te explica qué hiciste bien y qué puedes mejorar. Es educativo: no da recomendaciones de inversión.',
    puntos: ['Revisión de tu proceso y de tu gestión del riesgo', 'Explicaciones en lenguaje sencillo', 'Solo con tus operaciones virtuales'] },
  { id: 'radar', eti: 'Radar', titulo: 'Noticias de fuentes oficiales', ilus: <IlusRadar />, enlace: '/radar', accion: 'Abrir el radar',
    texto: 'Avisos de la CNMV, el Banco de España, el BCE y la SEC en un solo sitio, con alertas que eliges tú.',
    puntos: ['Solo fuentes oficiales, con enlace al original', 'Alertas configurables', 'Se actualiza solo, sin recargar'] },
  { id: 'mercado', eti: 'Mercado real', titulo: 'Mira el mercado de verdad', ilus: <IlusMercadoReal />, enlace: '/mercado-real', accion: 'Ver el mercado real',
    texto: 'Paneles de cotizaciones de TradingView para comparar tu práctica con el mercado. Los datos pueden tener retraso y solo se cargan si los activas.',
    puntos: ['Índices, divisas, materias primas y criptomonedas', 'Datos de TradingView, marcados como reales', 'Tú decides si se cargan'] },
  { id: 'comunidad', eti: 'Comunidad', titulo: 'Aprende con otros', ilus: <IlusComunidad />, enlace: '/foros', accion: 'Entrar en los foros',
    texto: 'Foros de cada valor, perfiles de inversores y un espacio para seguir a quien más te enseña.',
    puntos: ['Foro de cada valor del simulador', 'Sigue a otros inversores', 'Normas claras y moderación'] },
];

const FOTOGRAMAS = 240;

export default function Inicio() {
  const { sesion } = useSesion();
  const botones = sesion
    ? <><Link href="/simulador" className="boton-oro text-base">Ir al simulador</Link><Link href="/aprende" className="rounded-lg border border-white/40 px-4 py-2 font-semibold hover:border-oro hover:text-oro">Seguir aprendiendo</Link></>
    : <><Link href="/registro" className="boton-oro text-base">Crear cuenta gratis</Link><Link href="/entrar" className="rounded-lg border border-white/40 px-4 py-2 font-semibold hover:border-oro hover:text-oro">Ya tengo cuenta</Link></>;
  return (
    <div className="space-y-16 pb-4 sm:space-y-24">
      <HeroScroll carpeta="/cine/inicio" fotogramas={FOTOGRAMAS} testid="inicio-hero" etiqueta="Presentación de FintradeX" fases={[
        <>
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro">Simulador de bolsa educativo</p>
          <h1 className="mt-3 text-4xl font-extrabold leading-tight sm:text-6xl">Aprende a invertir <span className="text-oro">sin arriesgar tu dinero</span></h1>
          <p className="mt-4 max-w-md text-lg text-white/85">Simulador, formación, retos y noticias en una sola cuenta gratuita.</p>
          <div className="mt-7 flex flex-wrap gap-3">{botones}</div>
          <p className="mt-4 text-xs text-white/65">Dinero virtual · Precios simulados salvo los marcados como «Real» · No es asesoramiento financiero</p>
        </>,
        <Fase key="sim" eti="Simulador" titulo="Practica con dinero virtual" texto="Elige tu capital de práctica, de 500 a 100.000 € o $, y opera como en una plataforma real. Si te equivocas, solo pierdes dinero de mentira." />,
        <Fase key="met" eti="Aprende con método" titulo="Cada operación, una lección" texto="Formación paso a paso, retos con tus amigos y FindiX AI, que revisa tus operaciones virtuales y te explica qué mejorar." />,
        <Fase key="fin" eti="FintradeX" titulo="Tu primera operación empieza aquí" texto="Crea tu cuenta gratis en un minuto. Sin tarjeta y sin datos bancarios.">{botones}</Fase>,
      ]} />

      <BannerMateriales />

      <nav aria-label="Lo que incluye tu cuenta" className="flex flex-wrap justify-center gap-2">
        {BLOQUES.map((b) => <a key={b.id} href={`#${b.id}`} className="rounded-full border border-linea bg-white px-4 py-1.5 text-sm font-semibold text-marino hover:border-oro">{b.eti}</a>)}
      </nav>

      {BLOQUES.map((b, i) => (
        <section key={b.id} id={b.id} className="mx-auto grid max-w-5xl scroll-mt-24 items-center gap-8 md:grid-cols-2 md:gap-14" data-testid={`bloque-${b.id}`}>
          <div className={i % 2 ? 'md:order-2' : ''}>{b.ilus}</div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro-oscuro">{b.eti}</p>
            <h2 className="mt-2 text-3xl font-bold text-marino">{b.titulo}</h2>
            <p className="mt-3 text-texto-2">{b.texto}</p>
            <ul className="mt-4 space-y-2">
              {b.puntos.map((p) => <li key={p} className="flex gap-2 text-sm"><span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-oro" aria-hidden="true" />{p}</li>)}
            </ul>
            <Link href={sesion ? b.enlace : '/registro'} className="boton mt-5 inline-block">{sesion ? b.accion : 'Crear cuenta gratis'}</Link>
          </div>
        </section>
      ))}

      {sesion && (
        <section className="mx-auto max-w-5xl rounded-2xl border border-oro bg-white p-6 sm:p-8" data-testid="inicio-pack">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-oro-oscuro">Para tu cuenta · {VENTA.abierta ? 'Ya disponible' : 'Próximamente'}</p>
          <h2 className="mt-2 text-2xl font-bold text-marino">Pack de materiales completo</h2>
          <p className="mt-2 text-sm text-texto-2">Los ebooks, el curso de Claude, la biblioteca de prompts y los casos prácticos completos, en PDF. {VENTA.abierta ? `${VENTA.precio}, pago único: el acceso se activa en tu cuenta al pagar.` : 'Todavía no está a la venta: apúntate a la lista de espera y te avisaremos.'}</p>
          <Link href="/pack" className="boton-oro mt-4 inline-block">Ver el pack</Link>
        </section>
      )}

      {!sesion && (
        <section className="mx-auto max-w-3xl rounded-3xl bg-marino px-6 py-12 text-center text-white" data-testid="inicio-cta">
          <h2 className="text-3xl font-bold">Todo esto, gratis con tu cuenta</h2>
          <p className="mt-3 text-white/80">Solo necesitas un correo. Sin tarjeta y sin datos bancarios.</p>
          <Link href="/registro" className="boton-oro mt-6 inline-block text-base">Crear cuenta gratis</Link>
        </section>
      )}
    </div>
  );
}
