'use client';
import Link from 'next/link';
import Mascota from '@/components/Mascota';
import TablaMercado, { type FilaInstrumento } from '@/components/TablaMercado';
import { Simulado, Cargando } from '@/components/ui';
import { usarDatos } from '@/lib/cliente/usarDatos';
import { useSesion } from '@/components/Sesion';

export default function Inicio() {
  const { datos } = usarDatos<{ instrumentos: FilaInstrumento[] }>('mercado/instrumentos', 60000);
  const { sesion } = useSesion();
  const destacados = datos?.instrumentos.filter((i) => ['ES35', 'US500', 'IBX', 'BMS', 'TXA', 'PCS', 'EURUSD', 'XAUUSD', 'BTCUSD'].includes(i.simbolo));
  return (
    <div className="space-y-8">
      <section className="grid items-center gap-6 rounded-2xl bg-marino p-8 text-white md:grid-cols-[1fr_auto]">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-oro">Simulador de bolsa online</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight md:text-4xl">Aprende a invertir en bolsa <span className="text-oro">sin arriesgar tu dinero</span></h1>
          <p className="mt-3 max-w-2xl text-white/85">FintradeX es un simulador de bolsa gratuito: empiezas con el capital virtual que elijas (de 500 a 100.000 € o $), compras y vendes acciones, usas órdenes condicionales y stop loss, y compites en retos contra tus amigos.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={sesion ? '/simulador' : '/registro'} className="boton-oro text-base">{sesion ? 'Ir al simulador' : 'Empezar ahora gratis'}</Link>
            <Link href="/retos" className="rounded-lg border border-white/40 px-4 py-2 font-semibold hover:border-oro hover:text-oro">Reta a tus amigos</Link>
          </div>
        </div>
        <Mascota tam={150} animo="feliz" />
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ['Simulador de bolsa', 'Acciones de 12 mercados, índices, divisas, materias primas y criptomonedas. Compra, venta en corto con CFD, órdenes condicionales y stops.', '/simulador'],
          ['Juego de bolsa', 'Organiza retos contra tus amigos o tu clase: elige las fechas y seguid la competición en un ranking privado.', '/retos'],
          ['Cómo invertir en bolsa', 'Aprende qué son los CFD, el stop loss, el apalancamiento o el RSI, y deja que FindiX AI revise tu forma de operar.', '/aprende'],
        ].map(([t, d, h]) => (
          <Link key={h} href={h} className="tarjeta block border-t-4 border-t-oro transition hover:shadow-md">
            <h2 className="subtitulo">{t}</h2><p className="mt-2 text-sm text-texto-2">{d}</p><span className="mt-3 inline-block text-sm font-bold text-marino-3">Entrar →</span>
          </Link>
        ))}
      </section>

      <section className="tarjeta">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h2 className="subtitulo">Mercados</h2><Link href="/mercados" className="enlace text-sm">Ver todos los mercados</Link></div>
        <Simulado />
        <div className="mt-3">{destacados ? <TablaMercado filas={destacados} /> : <Cargando />}</div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="tarjeta"><h2 className="subtitulo">Invertir en bolsa con retos</h2><p className="mt-2 text-sm text-texto-2">Reta a tus amigos a invertir. Gana quien más aumente el porcentaje de su cartera entre las fechas del reto; las comisiones no cuentan para que el juego sea justo.</p><Link href="/retos" className="boton-primario mt-3">Crear un reto</Link></div>
        <div className="tarjeta"><h2 className="subtitulo">Comunidad de inversores</h2><p className="mt-2 text-sm text-texto-2">Consulta el ranking, sigue a otros inversores en «Tu Rincón» y opina en el foro de cada valor.</p><div className="mt-3 flex gap-2"><Link href="/ranking" className="boton">Ranking</Link><Link href="/comunidad" className="boton">Inversores</Link><Link href="/foros" className="boton">Opiniones</Link></div></div>
      </section>
    </div>
  );
}
