// Datos legales de FintradeX. Los valores entre corchetes los debe completar el titular
// antes de publicar (aviso legal LSSI art. 10 y política de privacidad RGPD art. 13).
export const VERSION_LEGAL = '2026-12-09';
export const TITULAR = {
  nombre: process.env.NEXT_PUBLIC_TITULAR_NOMBRE || '[NOMBRE O RAZÓN SOCIAL DEL TITULAR]',
  nif: process.env.NEXT_PUBLIC_TITULAR_NIF || '[NIF]',
  direccion: process.env.NEXT_PUBLIC_TITULAR_DIRECCION || '[DIRECCIÓN POSTAL]',
  email: process.env.NEXT_PUBLIC_EMAIL_PRIVACIDAD || '[EMAIL DE PRIVACIDAD]',
  /** Solo si el titular es una sociedad: datos de inscripción en el Registro Mercantil (art. 10.1.b LSSI). */
  registro: process.env.NEXT_PUBLIC_TITULAR_REGISTRO || '',
  completo: Boolean(process.env.NEXT_PUBLIC_TITULAR_NOMBRE && process.env.NEXT_PUBLIC_TITULAR_NIF && process.env.NEXT_PUBLIC_EMAIL_PRIVACIDAD),
};
export const EDAD_MINIMA = 14;
