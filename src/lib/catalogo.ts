// Catálogo de instrumentos de FintradeX.
// Las empresas e índices son FICTICIOS: sus precios los genera el simulador («Simulado»).
// Las divisas, materias primas y criptomonedas con fuente 'simulado' usan nombres reales,
// pero sus precios también los genera el simulador.
// Los instrumentos con fuente 'bce' o 'coingecko' usan precios REALES:
//  - 'bce': cambios de referencia del Banco Central Europeo (un dato al día: «cierre diario»).
//  - 'coingecko': precio de mercado de CoinGecko, con unos minutos de retraso («retrasado»).

export type Clase = 'accion' | 'indice' | 'divisa' | 'materia' | 'cripto';
export type Sesion = 'eu' | 'us' | 'mx' | 'br' | 'ar' | 'au' | 'fx' | 'cripto' | 'bce';
export type Fuente = 'simulado' | 'bce' | 'coingecko';

export interface Instrumento {
  simbolo: string;
  nombre: string;
  mercado: string;
  clase: Clase;
  divisa: string;
  decimales: number;
  margen: number;        // garantía CFD (límites ESMA para clientes minoristas)
  contado: boolean;      // se puede comprar al contado
  sesion: Sesion;
  fuente: Fuente;
  /** Identificador en la fuente real: divisa del BCE o id de CoinGecko. */
  idFuente?: string;
  base: number;          // precio de referencia de la simulación
  vol: number;           // volatilidad anual aproximada
  sector?: string;
  descripcion?: string;
}

const acc = (simbolo: string, nombre: string, mercado: string, divisa: string, sesion: Sesion, base: number, vol: number, sector: string, descripcion: string): Instrumento =>
  ({ fuente: 'simulado', simbolo, nombre, mercado, clase: 'accion', divisa, decimales: base < 10 ? 3 : 2, margen: 0.2, contado: true, sesion, base, vol, sector, descripcion });
const ind = (simbolo: string, nombre: string, mercado: string, divisa: string, sesion: Sesion, base: number): Instrumento =>
  ({ fuente: 'simulado', simbolo, nombre, mercado, clase: 'indice', divisa, decimales: 1, margen: 0.05, contado: false, sesion, base, vol: 0.17, sector: 'Índice', descripcion: 'Índice ficticio compuesto por las empresas simuladas de este mercado.' });
const div = (simbolo: string, nombre: string, base: number, vol: number, margen = 0.0333): Instrumento =>
  ({ fuente: 'simulado', simbolo, nombre, mercado: 'Divisas', clase: 'divisa', divisa: simbolo.slice(3), decimales: base > 20 ? 3 : 5, margen, contado: false, sesion: 'fx', base, vol });
const mat = (simbolo: string, nombre: string, base: number, vol: number, margen: number, dec = 2): Instrumento =>
  ({ fuente: 'simulado', simbolo, nombre, mercado: 'Materias primas', clase: 'materia', divisa: 'USD', decimales: dec, margen, contado: false, sesion: 'fx', base, vol });
const cri = (simbolo: string, nombre: string, base: number, vol: number, dec = 2): Instrumento =>
  ({ fuente: 'simulado', simbolo, nombre, mercado: 'Criptomonedas', clase: 'cripto', divisa: 'USD', decimales: dec, margen: 0.5, contado: true, sesion: 'cripto', base, vol });
// Precio real del BCE: cotiza la divisa extranjera por 1 euro, como publica el BCE.
const bce = (moneda: string, nombre: string, decimales: number, margen = 0.0333): Instrumento =>
  ({ fuente: 'bce', idFuente: moneda, simbolo: `EUR${moneda}.BCE`, nombre: `${nombre} · cambio del BCE`, mercado: 'Divisas (BCE, real)', clase: 'divisa', divisa: moneda, decimales, margen, contado: false, sesion: 'bce', base: 1, vol: 0,
     descripcion: `Cambio de referencia oficial del Banco Central Europeo: ${moneda} por 1 euro. Se publica una vez al día (días hábiles, hacia las 16:00 hora central europea).` });
// Precio real de CoinGecko, en dólares.
const cg = (id: string, simbolo: string, nombre: string, decimales: number): Instrumento =>
  ({ fuente: 'coingecko', idFuente: id, simbolo: `${simbolo}USD.CG`, nombre: `${nombre} · precio real`, mercado: 'Criptomonedas (real)', clase: 'cripto', divisa: 'USD', decimales, margen: 0.5, contado: true, sesion: 'cripto', base: 1, vol: 0,
     descripcion: `Precio de mercado de ${nombre} en dólares según CoinGecko (media de muchas plataformas), con unos minutos de retraso.` });

export const INSTRUMENTOS: Instrumento[] = [
  // España (ficticias)
  ind('ES35', 'Índice FX España 35', 'España', 'EUR', 'eu', 11800),
  acc('IBX', 'Iberexa Energía', 'España', 'EUR', 'eu', 14.2, 0.22, 'Energía', 'Eléctrica integrada ficticia: generación renovable y redes.'),
  acc('BMS', 'Banco Meseta', 'España', 'EUR', 'eu', 6.35, 0.3, 'Banca', 'Banco minorista ficticio con presencia nacional.'),
  acc('TXA', 'Textil Alborán', 'España', 'EUR', 'eu', 38.5, 0.28, 'Consumo', 'Cadena de moda ficticia con tiendas en 40 países.'),
  acc('CDU', 'Construcciones Duero', 'España', 'EUR', 'eu', 27.9, 0.27, 'Construcción', 'Constructora y concesionaria de infraestructuras ficticia.'),
  acc('TLC', 'Telecom Cantábrico', 'España', 'EUR', 'eu', 4.12, 0.24, 'Telecomunicaciones', 'Operador de telecomunicaciones ficticio.'),
  acc('FGU', 'Farma Guadiana', 'España', 'EUR', 'eu', 19.7, 0.32, 'Salud', 'Laboratorio farmacéutico ficticio.'),
  acc('HMA', 'Hoteles Mar Azul', 'España', 'EUR', 'eu', 8.9, 0.35, 'Turismo', 'Cadena hotelera vacacional ficticia.'),
  acc('ACT', 'Aceros Tormes', 'España', 'EUR', 'eu', 11.4, 0.36, 'Industria', 'Siderúrgica ficticia especializada en acero inoxidable.'),
  // Alemania
  ind('DE40', 'Índice FX Alemania 40', 'Alemania', 'EUR', 'eu', 19400),
  acc('NHL', 'Nordhafen Logistik', 'Alemania', 'EUR', 'eu', 64.3, 0.27, 'Transporte', 'Operador logístico portuario ficticio.'),
  acc('KCH', 'Kessler Chemie', 'Alemania', 'EUR', 'eu', 82.1, 0.29, 'Química', 'Grupo químico ficticio.'),
  acc('ETS', 'Elbtal Software', 'Alemania', 'EUR', 'eu', 151.6, 0.33, 'Tecnología', 'Software empresarial ficticio.'),
  // Francia
  ind('FR40', 'Índice FX Francia 40', 'Francia', 'EUR', 'eu', 7600),
  acc('LOE', 'Loire Énergies', 'Francia', 'EUR', 'eu', 23.8, 0.24, 'Energía', 'Compañía energética ficticia.'),
  acc('MLV', 'Maison Lavande', 'Francia', 'EUR', 'eu', 412.5, 0.26, 'Lujo', 'Grupo de perfumería y lujo ficticio.'),
  acc('AGA', 'Aéro Garonne', 'Francia', 'EUR', 'eu', 96.4, 0.31, 'Aeroespacial', 'Fabricante aeroespacial ficticio.'),
  // Italia, Holanda, Portugal
  acc('BAR', 'Banca Arno', 'Italia', 'EUR', 'eu', 7.85, 0.33, 'Banca', 'Banco italiano ficticio.'),
  acc('MBR', 'Moda Brera', 'Italia', 'EUR', 'eu', 54.2, 0.3, 'Lujo', 'Casa de moda ficticia.'),
  acc('DCH', 'Delftse Chips', 'Holanda', 'EUR', 'eu', 312.4, 0.4, 'Tecnología', 'Fabricante ficticio de maquinaria para semiconductores.'),
  acc('PDB', 'Polderbank', 'Holanda', 'EUR', 'eu', 15.3, 0.27, 'Banca', 'Banco neerlandés ficticio.'),
  acc('TJE', 'Tejo Energia', 'Portugal', 'EUR', 'eu', 5.62, 0.23, 'Energía', 'Eléctrica portuguesa ficticia.'),
  acc('BDO', 'Banco Douro', 'Portugal', 'EUR', 'eu', 0.418, 0.38, 'Banca', 'Banco portugués ficticio.'),
  // EE. UU.
  ind('US500', 'Índice FX EE. UU. 500', 'EE. UU.', 'USD', 'us', 5900),
  acc('PCS', 'Pinecrest Software', 'EE. UU.', 'USD', 'us', 228.4, 0.3, 'Tecnología', 'Software en la nube ficticio.'),
  acc('RWM', 'Redwood Motors', 'EE. UU.', 'USD', 'us', 187.3, 0.55, 'Automoción', 'Fabricante ficticio de coches eléctricos.'),
  acc('HBC', 'Harborline Bancorp', 'EE. UU.', 'USD', 'us', 61.7, 0.27, 'Banca', 'Banco estadounidense ficticio.'),
  acc('CPL', 'Copperline Mining', 'EE. UU.', 'USD', 'us', 42.9, 0.38, 'Minería', 'Minera de cobre ficticia.'),
  acc('BWP', 'Bluewave Pharma', 'EE. UU.', 'USD', 'us', 133.8, 0.29, 'Salud', 'Farmacéutica ficticia.'),
  acc('SMR', 'Summitway Retail', 'EE. UU.', 'USD', 'us', 77.2, 0.25, 'Consumo', 'Distribución minorista ficticia.'),
  // Latinoamérica y Australia
  acc('GSM', 'Grupo Sierra Madre', 'México', 'MXN', 'mx', 142.6, 0.3, 'Consumo', 'Conglomerado de alimentación ficticio.'),
  acc('CPA', 'Cementos del Pacífico', 'México', 'MXN', 'mx', 18.4, 0.32, 'Construcción', 'Cementera ficticia.'),
  acc('MSV', 'Mineração Serra Verde', 'Brasil', 'BRL', 'br', 61.3, 0.35, 'Minería', 'Minera de hierro ficticia.'),
  acc('BPS', 'Banco Paraná Sul', 'Brasil', 'BRL', 'br', 27.1, 0.31, 'Banca', 'Banco brasileño ficticio.'),
  acc('AGL', 'Agro Llanura', 'Argentina', 'ARS', 'ar', 2450, 0.5, 'Agricultura', 'Productora agrícola ficticia.'),
  acc('EPT', 'Energía Patagónica', 'Argentina', 'ARS', 'ar', 8900, 0.55, 'Energía', 'Petrolera ficticia.'),
  acc('OBR', 'Outback Resources', 'Australia', 'AUD', 'au', 38.6, 0.3, 'Minería', 'Minera ficticia de litio y hierro.'),
  acc('CRB', 'Coralreef Bank', 'Australia', 'AUD', 'au', 22.4, 0.22, 'Banca', 'Banco australiano ficticio.'),
  // Divisas (nombres reales, precios simulados)
  div('EURUSD', 'Euro / Dólar estadounidense', 1.085, 0.07),
  div('GBPUSD', 'Libra esterlina / Dólar', 1.27, 0.08),
  div('USDJPY', 'Dólar / Yen japonés', 152.4, 0.09),
  div('EURGBP', 'Euro / Libra esterlina', 0.854, 0.06),
  div('AUDUSD', 'Dólar australiano / Dólar', 0.655, 0.1, 0.05),
  div('USDMXN', 'Dólar / Peso mexicano', 18.3, 0.12, 0.05),
  div('USDBRL', 'Dólar / Real brasileño', 5.45, 0.14, 0.05),
  div('USDARS', 'Dólar / Peso argentino', 1050, 0.25, 0.2),
  // Materias primas
  mat('XAUUSD', 'Oro (onza)', 2650, 0.15, 0.05),
  mat('XAGUSD', 'Plata (onza)', 31.2, 0.25, 0.1, 3),
  mat('BRENT', 'Petróleo Brent (barril)', 76.4, 0.3, 0.1),
  // Criptomonedas
  cri('BTCUSD', 'Bitcoin', 96000, 0.55),
  cri('ETHUSD', 'Ethereum', 3400, 0.65),
  cri('SOLUSD', 'Solana', 190, 0.8),
  cri('BNBUSD', 'BNB', 640, 0.6),
  cri('XRPUSD', 'XRP', 1.25, 0.8, 4),
  // Divisas con precio REAL (cierre diario del BCE)
  bce('USD', 'Euro / Dólar estadounidense', 4),
  bce('GBP', 'Euro / Libra esterlina', 4),
  bce('JPY', 'Euro / Yen japonés', 2),
  bce('CHF', 'Euro / Franco suizo', 4),
  bce('AUD', 'Euro / Dólar australiano', 4, 0.05),
  bce('MXN', 'Euro / Peso mexicano', 4, 0.05),
  bce('BRL', 'Euro / Real brasileño', 4, 0.05),
  // Criptomonedas con precio REAL (CoinGecko, retrasado)
  cg('bitcoin', 'BTC', 'Bitcoin', 2),
  cg('ethereum', 'ETH', 'Ethereum', 2),
  cg('solana', 'SOL', 'Solana', 2),
  cg('ripple', 'XRP', 'XRP', 4),
  cg('binancecoin', 'BNB', 'BNB', 2),
];

export const MAPA: Record<string, Instrumento> = Object.fromEntries(INSTRUMENTOS.map((i) => [i.simbolo, i]));
export const MERCADOS = [...new Set(INSTRUMENTOS.map((i) => i.mercado))];
export const DIVISAS_CUENTA = ['EUR', 'USD'] as const;
export type DivisaCuenta = (typeof DIVISAS_CUENTA)[number];
export const esReal = (i: Pick<Instrumento, 'fuente'>) => i.fuente !== 'simulado';
