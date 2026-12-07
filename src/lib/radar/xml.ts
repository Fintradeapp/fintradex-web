// Lector mínimo de RSS 2.0 y Atom, sin dependencias. Tolera mayúsculas en las etiquetas (CNMV usa <Title>).

export interface ElementoFeed { titulo: string; enlace: string; fecha: string; descripcion: string; guid: string }

const ENTIDADES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', reg: '®', copy: '©', euro: '€', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' };

export function decodificar(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTIDADES[e.toLowerCase()] ?? m;
  });
}

/** Quita CDATA, etiquetas HTML y entidades, y compacta los espacios. */
export function textoPlano(s: string): string {
  let t = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  t = decodificar(t); // el HTML escapado (&lt;p&gt;) pasa a ser HTML
  t = t.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ');
  return decodificar(t).replace(/\s+/g, ' ').trim();
}

function etiqueta(bloque: string, nombre: string): string {
  const m = bloque.match(new RegExp(`<${nombre}(?:\\s[^>]*)?>([\\s\\S]*?)</${nombre}>`, 'i'));
  return m ? m[1] : '';
}

export function leerFeed(xml: string): ElementoFeed[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi);
  if (items) {
    return items.map((b) => ({
      titulo: textoPlano(etiqueta(b, 'title')),
      enlace: textoPlano(etiqueta(b, 'link')),
      fecha: textoPlano(etiqueta(b, 'pubDate') || etiqueta(b, 'dc:date') || etiqueta(b, 'a10:updated')),
      descripcion: textoPlano(etiqueta(b, 'description')),
      guid: textoPlano(etiqueta(b, 'guid')),
    }));
  }
  const entradas = xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) ?? [];
  return entradas.map((b) => {
    const href = b.match(/<link[^>]*href="([^"]+)"/i);
    return {
      titulo: textoPlano(etiqueta(b, 'title')),
      enlace: href ? decodificar(href[1]) : '',
      fecha: textoPlano(etiqueta(b, 'published') || etiqueta(b, 'updated')),
      descripcion: textoPlano(etiqueta(b, 'summary') || etiqueta(b, 'content')),
      guid: textoPlano(etiqueta(b, 'id')),
    };
  });
}

/** Algunas fuentes (ESMA) no llevan pubDate y ponen la fecha dentro del HTML de la descripción. */
export function fechaEnDescripcion(xmlItem: string): string {
  const m = decodificar(xmlItem).match(/datetime="([0-9T:+\-Z.]+)"/);
  return m ? m[1] : '';
}

export function leerFeedConFechas(xml: string): ElementoFeed[] {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi);
  const lista = leerFeed(xml);
  if (items && items.length === lista.length) {
    lista.forEach((e, i) => { if (!e.fecha) e.fecha = fechaEnDescripcion(items[i]); });
  }
  return lista;
}
