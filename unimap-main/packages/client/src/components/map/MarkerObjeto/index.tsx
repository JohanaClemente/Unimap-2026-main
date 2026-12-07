import { Objeto } from '../../../utils/types';
import { obtenerEstiloCategoria } from '../../../constants/diseno';

const escaparHtml = (texto: string) =>
  texto.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Limpia nombres que vienen de QGIS (p. ej. "Edificio_C" -> "Edificio C") */
export const formatearNombre = (nombre = '') => nombre.replace(/_/g, ' ').trim();

/**
 * HTML de la etiqueta de un lugar en el mapa: una píldora blanca con el nombre
 * y, para categorías destacadas, un punto del color de la categoría.
 * Se genera como texto plano (sin React) porque Leaflet lo inserta como DivIcon.
 */
export function crearHtmlEtiqueta(objeto: Objeto, seleccionado: boolean) {
  const { nombreCorto, nombre, categoria } = objeto;
  const estilo = obtenerEstiloCategoria(categoria?._id);
  const texto = escaparHtml(formatearNombre(nombreCorto || nombre));
  const punto =
    seleccionado || estilo.punto
      ? `<i class="etiqueta-lugar__punto" style="background:${estilo.acento}"></i>`
      : '';

  return `<div class="etiqueta-lugar__pill">${punto}<span>${texto}</span></div>`;
}
