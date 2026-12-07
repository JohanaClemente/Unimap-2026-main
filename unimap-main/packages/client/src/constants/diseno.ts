/**
 * Tokens de diseño del mapa.
 */
export const DISENO = {
  azulMarino: '#0B2F8F',
  azulMarinoHover: '#0A2878',
  fondoMapa: '#EEF0F4',
  campusRelleno: '#E6ECF8',
  campusBorde: '#6F95F2',
  lavanda: '#ECEEFB',
  lavandaBorde: '#D5DAF3',
  texto: '#1B1F2A',
  textoSecundario: '#5B6170',
  verde: '#1E8A3E',
  caminoBorde: '#C3CDE6',
  caminoRelleno: '#FFFFFF',
  sombra: '0 2px 8px rgba(17, 24, 39, 0.12)',
  sombraFuerte: '0 8px 24px rgba(17, 24, 39, 0.16)',
};

export type EstiloCategoria = {
  /** Color base de la cara superior */
  relleno: string;
  /** Color claro (arriba) del degradado de la cara superior */
  claro: string;
  /** Color del costado del bloque (efecto 2.5D) */
  lado: string;
  borde: string;
  /** Color del punto en la etiqueta y del ícono del chip */
  acento: string;
  /** Las categorías "base" (edificios) no llevan punto en la etiqueta */
  punto: boolean;
};

const BASE: EstiloCategoria = {
  relleno: '#B9CDF8',
  claro: '#E3ECFF',
  lado: '#8DA9E6',
  borde: '#7FA2EE',
  acento: '#2F5FD0',
  punto: false,
};

const bloque = (relleno: string, claro: string, lado: string, acento = relleno): EstiloCategoria => ({
  relleno,
  claro,
  lado,
  borde: '#FFFFFF',
  acento,
  punto: true,
});

const ESTILOS_CATEGORIA: Record<string, EstiloCategoria> = {
  edificios: BASE,
  aulas: BASE,
  administracion: BASE,
  laboratorios: bloque('#E3820F', '#F7A646', '#B45F05'),
  'zonas-deportivas': bloque('#1F9145', '#47B96A', '#14682F'),
  atencion: bloque('#E0483E', '#F0766D', '#A92E26'),
  auditorios: bloque('#7C5CE0', '#A08AF0', '#5537B5'),
  bibliotecas: bloque('#B7793A', '#D49F66', '#8A5523'),
  sanitarios: bloque('#AEB4C0', '#D0D5DE', '#858C99', '#6B7280'),
};

/** Categorías con estilo propio (para generar los degradados SVG) */
export const CATEGORIAS_CON_ESTILO = Object.keys(ESTILOS_CATEGORIA);

export const obtenerEstiloCategoria = (categoriaId?: string): EstiloCategoria =>
  (categoriaId && ESTILOS_CATEGORIA[categoriaId]) || BASE;

/** Id del degradado SVG de la cara superior de una categoría */
export const idDegradado = (categoriaId?: string) =>
  `grad-${categoriaId && ESTILOS_CATEGORIA[categoriaId] ? categoriaId : 'edificios'}`;

/** Altura de la hoja del lugar según su vista (en px), para encuadrar el mapa */
export const ALTURA_HOJA = {
  /** Proporción de la pantalla que ocupa la hoja de detalle */
  detalle: 0.63,
  /** Altura de la hoja compacta en px */
  ruta: 196,
  /** Separación de la hoja flotante con los bordes de la pantalla */
  margen: 12,
};

export const alturaHojaPx = (vista: 'detalle' | 'ruta') =>
  vista === 'detalle'
    ? Math.round(window.innerHeight * ALTURA_HOJA.detalle) + ALTURA_HOJA.margen
    : ALTURA_HOJA.ruta + ALTURA_HOJA.margen;

/** Espacio que ocupan arriba el buscador y las categorías */
export const ALTURA_BARRA_SUPERIOR = 150;
