'use client';
import Link from 'next/link';
import { ESTADO_PACK } from '@/lib/venta';
import { useState } from 'react';
import { Titulo, Aviso } from '@/components/ui';
import { MATERIALES } from '@/lib/materiales';
import { BotonPdf } from '@/components/MaterialesPrivados';

const LECCIONES: { t: string; p: string[] }[] = [
  { t: '1. Cómo funciona FintradeX', p: [
    'Empiezas con el capital virtual que elijas, de 500 a 100.000 € o $. Puedes comprar y vender acciones al contado o abrir CFD sobre acciones, índices, divisas, materias primas y criptomonedas.',
    'Los precios los genera el simulador: no son cotizaciones reales y las empresas e índices son ficticios. Sirven para practicar el proceso, no para predecir el mercado real.',
    'Cada orden se valida en el servidor: saldo, garantía, horario del mercado y cantidades.'] },
  { t: '2. Contado frente a CFD', p: [
    'Al contado compras el activo: pagas el importe completo y solo ganas si sube.',
    'Un CFD es un contrato por diferencias: solo inmovilizas una garantía (un porcentaje del nominal) y puedes ganar si sube (compra) o si baja (venta). Las pérdidas se calculan sobre el nominal completo, por eso el apalancamiento amplifica tanto las ganancias como las pérdidas.'] },
  { t: '3. Tipos de orden', p: [
    'A mercado: se ejecuta al precio actual (compras al precio de venta «ask» y vendes al de compra «bid»). Si el mercado está cerrado, se ejecuta en la apertura.',
    'Condicional: se ejecuta cuando el precio cruza el nivel que indicas. Puedes añadir un precio de cancelación y una fecha de caducidad.',
    'Stop loss y stop profit: cierran la posición automáticamente cuando el precio alcanza un nivel de pérdida o de beneficio.'] },
  { t: '4. Gestión del riesgo', p: [
    'Decide cuánto estás dispuesto a perder antes de entrar. Una referencia habitual en formación es arriesgar un porcentaje pequeño del capital en cada operación; el panel de órdenes calcula la cantidad a partir del riesgo y el stop.',
    'Diversifica: no concentres toda la cartera en un mismo valor o sector.',
    'Si el valor de la cuenta cae por debajo del 50 % de la garantía usada, el simulador cierra posiciones (cierre forzoso), como hacen los brokers regulados en la UE.'] },
  { t: '5. Analizar tus resultados', p: [
    'Revisa Historial, Evolución y Estadísticas: tasa de acierto, beneficio medio frente a pérdida media, factor de beneficio y caída máxima (drawdown).',
    'Con pocas operaciones (menos de 30) las estadísticas dicen muy poco: el azar pesa mucho.',
    'Escribe en tu diario por qué abres y cierras cada operación, y pide a FindiX AI que revise tu proceso.'] },
];
const GLOSARIO: [string, string][] = [
  ['Apalancamiento', 'Operar con un nominal mayor que el dinero inmovilizado. Con una garantía del 5 %, el apalancamiento es 20:1.'],
  ['Ask / Bid', 'Precio al que puedes comprar (ask) y al que puedes vender (bid). La diferencia es el diferencial o spread.'],
  ['Bandas de Bollinger', 'Media móvil con dos bandas a una distancia de varias desviaciones típicas. Miden la volatilidad.'],
  ['CFD', 'Contrato por diferencias: liquida la diferencia de precio entre la apertura y el cierre sin poseer el activo.'],
  ['Comisión', 'Coste de cada operación. En FintradeX, un 0,1 % del importe, que se resta de tu efectivo virtual.'],
  ['Drawdown', 'Caída desde un máximo de la cartera hasta el mínimo posterior.'],
  ['Garantía (margen)', 'Parte del nominal que se bloquea para mantener abierto un CFD.'],
  ['MACD', 'Indicador basado en la diferencia entre dos medias exponenciales y su línea de señal.'],
  ['Media móvil', 'Promedio de los últimos N precios (simple, exponencial o ponderada). Suaviza la serie.'],
  ['Pip', 'Unidad mínima habitual de variación en divisas (0,0001 en la mayoría de pares; 0,01 con el yen).'],
  ['Posición larga / corta', 'Larga: ganas si sube. Corta: ganas si baja (en FintradeX, solo con CFD).'],
  ['RSI', 'Índice de fuerza relativa (0–100). Compara las subidas y bajadas recientes; valores extremos indican movimientos fuertes, no garantizan giros.'],
  ['Stop loss', 'Orden que cierra la posición si el precio llega a un nivel de pérdida.'],
  ['Stop profit (take profit)', 'Orden que cierra la posición si el precio llega a un nivel de beneficio.'],
  ['Volatilidad', 'Amplitud de las variaciones de precio. Más volatilidad implica más riesgo.'],
];

export default function Aprende() {
  const [q, setQ] = useState('');
  const g = GLOSARIO.filter(([a, b]) => `${a} ${b}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Titulo sub="Contenido educativo propio de FintradeX. No es asesoramiento financiero.">Aprende</Titulo>
      <Aviso>Operar con productos apalancados en la vida real implica un alto riesgo de perder dinero. Lo que practiques aquí no garantiza resultados reales.</Aviso>
      <section aria-labelledby="materiales" className="space-y-3">
        <h2 id="materiales" className="subtitulo">Materiales de formación</h2>
        <div className="grid gap-3 sm:grid-cols-2" data-testid="materiales">
          {MATERIALES.map((m) => (
            <article key={m.id} className="flex flex-col rounded-sm border border-linea bg-white p-5 transition hover:border-oro hover:shadow-none">
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-oro-oscuro">{m.tipo}</p>
              <h3 className="mt-1 text-lg font-bold text-marino">{m.titulo}</h3>
              <p className="mt-2 flex-1 text-sm">{m.descripcion}</p>
              <p className="mt-2 text-xs text-texto-2">{m.paginas}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link className="boton-primario" href={`/aprende/${m.id}`}>{m.id === 'prompts' ? 'Abrir la biblioteca' : 'Leer'}</Link>
                <BotonPdf material={m} texto="PDF" />
              </div>
            </article>
          ))}
        </div>
        <p className="text-xs text-texto-2">Los índices son públicos. Con una cuenta gratuita lees las secciones de muestra; el texto completo y los PDF forman parte del pack de materiales, que {ESTADO_PACK} (<Link className="enlace" href="/pack">pack y recurso gratuito</Link>). Orden recomendado: el ebook para la base, los casos prácticos para aplicarla, y el curso de Claude con la biblioteca de prompts para estudiar con ayuda de la IA. La rutina diaria que los une está en el capítulo 20 del curso.</p>
      </section>
      <h2 className="subtitulo pt-2">Guía rápida del simulador</h2>
      {LECCIONES.map((l) => (
        <details key={l.t} className="tarjeta" open={l.t.startsWith('1.')}>
          <summary className="cursor-pointer font-bold text-marino">{l.t}</summary>
          {l.p.map((x) => <p key={x} className="mt-2 text-sm">{x}</p>)}
        </details>
      ))}
      <section className="tarjeta">
        <h2 className="subtitulo">Glosario</h2>
        <input className="campo my-2" placeholder="Buscar término" value={q} onChange={(e) => setQ(e.target.value)} />
        <dl className="space-y-2">{g.map(([a, b]) => <div key={a}><dt className="font-bold">{a}</dt><dd className="text-sm">{b}</dd></div>)}</dl>
        {g.length === 0 && <p className="text-sm text-texto-2">Sin resultados.</p>}
      </section>
      <div className="flex gap-2"><Link className="boton-oro" href="/simulador">Practicar en el simulador</Link><Link className="boton" href="/simulador/findix">Hablar con FindiX AI</Link></div>
    </div>
  );
}
