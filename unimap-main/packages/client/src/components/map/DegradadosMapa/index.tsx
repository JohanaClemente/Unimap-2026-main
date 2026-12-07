import { FC } from 'react';

import {
  CATEGORIAS_CON_ESTILO,
  idDegradado,
  obtenerEstiloCategoria,
} from '../../../constants/diseno';

/**
 * Degradados SVG para los polígonos del mapa. Leaflet asigna `fill="url(#id)"`
 * y el navegador resuelve el id en cualquier <svg> del documento.
 */
const DegradadosMapa: FC = () => (
  <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
    <defs>
      {/* Campus: lavanda claro hacia azul muy suave */}
      <linearGradient id="grad-campus" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#F1F3FC" />
        <stop offset="55%" stopColor="#E6EBFA" />
        <stop offset="100%" stopColor="#DCE3FA" />
      </linearGradient>

      {/* Cara superior de cada categoría: claro arriba, color base abajo */}
      {CATEGORIAS_CON_ESTILO.map((categoria) => {
        const { claro, relleno } = obtenerEstiloCategoria(categoria);
        return (
          <linearGradient key={categoria} id={idDegradado(categoria)} x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0%" stopColor={claro} />
            <stop offset="100%" stopColor={relleno} />
          </linearGradient>
        );
      })}

      {/* Lugar seleccionado */}
      <linearGradient id="grad-seleccionado" x1="0" y1="0" x2="0.35" y2="1">
        <stop offset="0%" stopColor="#F1F4FF" />
        <stop offset="100%" stopColor="#D3DEFB" />
      </linearGradient>
    </defs>
  </svg>
);

export default DegradadosMapa;
