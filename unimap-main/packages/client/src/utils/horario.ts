import { Carga } from './types';
import { nombreInterior } from './croquis';

/** Minutos desde la medianoche de una hora "HH:mm" (acepta "8:50") */
export const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** "8:50" -> "08:50" */
export const normalizarHora = (hora: string) => {
  const total = aMinutos(hora);
  const h = String(Math.floor(total / 60)).padStart(2, '0');
  const m = String(total % 60).padStart(2, '0');
  return `${h}:${m}`;
};

export const minutosAhora = () => {
  const ahora = new Date();
  return ahora.getHours() * 60 + ahora.getMinutes();
};

/** Días en orden de lunes a domingo, con su número según getDay (0 = domingo) */
export const DIAS_SEMANA = [
  { dia: 1, corto: 'lun', nombre: 'Lunes' },
  { dia: 2, corto: 'mar', nombre: 'Martes' },
  { dia: 3, corto: 'mié', nombre: 'Miércoles' },
  { dia: 4, corto: 'jue', nombre: 'Jueves' },
  { dia: 5, corto: 'vie', nombre: 'Viernes' },
  { dia: 6, corto: 'sáb', nombre: 'Sábado' },
  { dia: 0, corto: 'dom', nombre: 'Domingo' },
];

export const nombreDiaCorto = (dia: number) => {
  const corto = DIAS_SEMANA.find((d) => d.dia === Number(dia))?.corto ?? '';
  return corto.charAt(0).toUpperCase() + corto.slice(1);
};

const CONECTORES = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'a', 'en']);

/** Abreviatura de una clase: "Programación" -> "PROG", "Bases de Datos" -> "B.D." */
export function abreviarClase(nombre = '') {
  const palabras = nombre
    .split(/\s+/)
    .filter((p) => p && !CONECTORES.has(p.toLowerCase()));
  if (palabras.length <= 1) {
    return (palabras[0] ?? nombre).slice(0, 4).toUpperCase();
  }
  return palabras
    .slice(0, 3)
    .map((p) => `${p.charAt(0).toUpperCase()}.`)
    .join('');
}

/** Código corto de un lugar: nombreCorto o "Aula 01" -> "A01" */
export function codigoLugar(lugar?: Carga['lugar']) {
  if (!lugar) return '';
  if (lugar.nombreCorto) return lugar.nombreCorto;
  const nombre = nombreInterior(lugar.nombre);
  const numeros = nombre.match(/\d+/g)?.join('') ?? '';
  const palabras = nombre
    .replace(/\d+/g, '')
    .split(/\s+/)
    .filter((p) => p && !CONECTORES.has(p.toLowerCase()));
  if (!numeros && palabras.length === 1) return palabras[0].slice(0, 4).toUpperCase();
  return (palabras.map((p) => p.charAt(0).toUpperCase()).join('') + numeros).slice(0, 6);
}

/** Ordena por día (lunes primero) y hora de inicio */
export const ordenarCarga = (carga: Carga[]) =>
  [...carga].sort((a, b) => {
    const diaA = (Number(a.dia) + 6) % 7;
    const diaB = (Number(b.dia) + 6) % 7;
    return diaA - diaB || aMinutos(a.horaInicio) - aMinutos(b.horaInicio);
  });

/**
 * Próxima clase a partir de ahora (incluye la que está en curso), buscando
 * en el resto de la semana y dando la vuelta a la siguiente.
 */
export function proximaClase(carga: Carga[], hoy = new Date().getDay()) {
  const ahora = minutosAhora();
  const ordenadas = ordenarCarga(carga);
  const posicionHoy = (hoy + 6) % 7;
  const clave = (c: Carga) => ((Number(c.dia) + 6) % 7) * 1440 + aMinutos(c.horaFin);
  const limite = posicionHoy * 1440 + ahora;
  return ordenadas.find((c) => clave(c) > limite) ?? ordenadas[0];
}
