import { Objeto } from './types';
import { obtenerCentroide } from './functions';

export type Ala = 'Ala Norte' | 'Ala Sur' | 'Ala Oeste' | 'Ala Este';

export type Croquis = {
  /** Fila superior del croquis (norte, u oeste en edificios orientados N-S) */
  norte: Objeto[];
  /** Fila inferior del croquis (sur, o este) */
  sur: Objeto[];
  alaPorId: Map<string, Ala>;
  /** Extremos del pasillo, de izquierda a derecha */
  extremos: [string, string];
};

/**
 * Nombre corto de un espacio interior, sin la referencia al edificio:
 * "Aula_01 del Edificio B" -> "Aula 01", "Baños_Edificio A" -> "Baños",
 * "Taller del Centro de Computo" -> "Taller".
 */
export function nombreInterior(nombre = '') {
  const limpio = nombre
    .replace(/_/g, ' ')
    .replace(/\s+(del?\s+)?(edif\w*|centro de c[oó]mputo)\b.*$/i, '')
    .replace(/\s+-\s+.*$/, '')
    .trim();
  return limpio || nombre.replace(/_/g, ' ');
}

const ETIQUETAS_CATEGORIA: Record<string, string> = {
  aulas: 'Aula',
  administracion: 'Oficina',
  laboratorios: 'Lab.',
  sanitarios: 'WC',
  atencion: 'Atención',
  bibliotecas: 'Biblio.',
  auditorios: 'Audit.',
};

export const etiquetaCategoria = (categoriaId?: string, nombre = '') =>
  (categoriaId && ETIQUETAS_CATEGORIA[categoriaId]) || nombre;

export function nombrePiso(piso: number, totalPisos: number) {
  if (piso === 1) return 'Planta baja';
  if (piso === 2 && totalPisos === 2) return 'Planta alta';
  return `Piso ${piso}`;
}

/**
 * Arma un croquis esquemático a partir de la posición real de cada espacio:
 * 1. Calcula el eje largo del edificio (análisis de componentes principales
 *    sobre los centros de los espacios).
 * 2. Separa los espacios en dos filas en el hueco más grande perpendicular a
 *    ese eje, que es donde normalmente está el pasillo.
 * 3. Ordena cada fila a lo largo del eje (de oeste a este, o de norte a sur).
 */
export function construirCroquis(edificio: Objeto, interiores: Objeto[]): Croquis {
  const centro = obtenerCentroide(edificio.geometria);
  const escalaLng = Math.cos((centro.lat * Math.PI) / 180);

  // Coordenadas locales aproximadamente en la misma escala (x = este, y = norte)
  const puntos = interiores.map((objeto) => {
    const { lat, lng } = objeto.centroide ?? obtenerCentroide(objeto.geometria);
    return { objeto, x: (lng - centro.lng) * escalaLng, y: lat - centro.lat };
  });

  const n = puntos.length;
  const mx = puntos.reduce((a, p) => a + p.x, 0) / n;
  const my = puntos.reduce((a, p) => a + p.y, 0) / n;
  let sxx = 0;
  let syy = 0;
  let sxy = 0;
  puntos.forEach(({ x, y }) => {
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
    sxy += (x - mx) * (y - my);
  });

  // Ángulo del eje largo
  const theta = n > 1 ? 0.5 * Math.atan2(2 * sxy, sxx - syy) : 0;
  const ejeEsteOeste = Math.abs(Math.cos(theta)) >= Math.abs(Math.sin(theta));
  // Dirección del eje: hacia el este (edificios E-O) o hacia el sur (edificios N-S)
  let ux = Math.cos(theta);
  let uy = Math.sin(theta);
  if (ejeEsteOeste ? ux < 0 : uy > 0) {
    ux = -ux;
    uy = -uy;
  }
  // Perpendicular: hacia el norte (E-O) o hacia el oeste (N-S)
  let vx = -uy;
  let vy = ux;
  if (ejeEsteOeste ? vy < 0 : vx > 0) {
    vx = -vx;
    vy = -vy;
  }

  const proyectados = puntos.map((p) => ({
    ...p,
    u: (p.x - mx) * ux + (p.y - my) * uy,
    v: (p.x - mx) * vx + (p.y - my) * vy,
  }));

  // Fila superior = los de mayor v; se corta en el hueco más grande
  const porV = [...proyectados].sort((a, b) => b.v - a.v);
  let corte = n;
  if (n > 1) {
    let mayorHueco = -1;
    for (let i = 1; i < n; i++) {
      const hueco = porV[i - 1].v - porV[i].v;
      if (hueco > mayorHueco) {
        mayorHueco = hueco;
        corte = i;
      }
    }
  }

  const porEje = (a: (typeof proyectados)[number], b: (typeof proyectados)[number]) => a.u - b.u;
  const superior = porV.slice(0, corte).sort(porEje);
  const inferior = porV.slice(corte).sort(porEje);

  const [alaSuperior, alaInferior]: [Ala, Ala] = ejeEsteOeste
    ? ['Ala Norte', 'Ala Sur']
    : ['Ala Oeste', 'Ala Este'];

  const alaPorId = new Map<string, Ala>();
  superior.forEach(({ objeto }) => alaPorId.set(objeto._id, alaSuperior));
  inferior.forEach(({ objeto }) => alaPorId.set(objeto._id, alaInferior));

  return {
    norte: superior.map(({ objeto }) => objeto),
    sur: inferior.map(({ objeto }) => objeto),
    alaPorId,
    extremos: ejeEsteOeste ? ['Oeste', 'Este'] : ['Norte', 'Sur'],
  };
}
