export const ZOOM_CAMPUS = 18;
export const ZOOM_OBJETO = 21;

/**
 * Ubicación FALSA del usuario para pruebas.
 * Mientras tenga valor, se usa en lugar del GPS (marcador del usuario y origen de las rutas).
 * Ponla en `null` para usar la ubicación real.
 */
export const UBICACION_PRUEBA: { lat: number; lng: number } | null = {
  lat: 24.788294,
  lng: -107.399313,
};
