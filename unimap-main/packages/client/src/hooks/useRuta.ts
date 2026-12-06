import { useCallback, useState } from 'react';
import { latLngBounds } from 'leaflet';

import { trpcVanilla } from '@api';

import useStore from '../store';
import { RutaTrazada } from '../utils/types';
import { UBICACION_PRUEBA } from '../constants/map';

const obtenerPosicionActual = () =>
  new Promise<{ lat: number; lng: number } | null>((resolve) => {
    if (UBICACION_PRUEBA) return resolve(UBICACION_PRUEBA);
    if (!('geolocation' in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 5000, maximumAge: 10000 }
    );
  });

const useRuta = () => {
  const { ruta, setRuta, campusId, map, showAlert } = useStore(
    ({ ruta, setRuta, campusId, map, showAlert }) => ({
      ruta,
      setRuta,
      campusId,
      map,
      showAlert,
    })
  );

  const [cargando, setCargando] = useState(false);

  const trazarRuta = useCallback(
    async (destinoId: string) => {
      if (!campusId) return false;
      setCargando(true);

      try {
        const origen = await obtenerPosicionActual();
        const resultado = (await trpcVanilla.rutas.trazar.query({
          campusId,
          destinoId,
          origen,
        })) as RutaTrazada;

        setRuta(resultado);

        const bounds = latLngBounds(
          resultado.geometry.coordinates.map(([lng, lat]) => [lat, lng])
        );
        // Un solo movimiento animado (pan + zoom), dejando espacio
        // para la barra de búsqueda (arriba) y el panel inferior
        map?.fitBounds(bounds, {
          paddingTopLeft: [40, 170],
          paddingBottomRight: [40, 170],
          maxZoom: 20,
          animate: true,
          duration: 0.6,
          easeLinearity: 0.5,
        });

        if (resultado.properties.origenSimulado) {
          showAlert({
            type: 'info',
            message:
              'No estás dentro del campus: la ruta inicia en la entrada.',
          });
        }
        return true;
      } catch (error) {
        showAlert({
          type: 'error',
          message:
            error instanceof Error ? error.message : 'No se pudo trazar la ruta.',
        });
        return false;
      } finally {
        setCargando(false);
      }
    },
    [campusId, map, setRuta, showAlert]
  );

  const limpiarRuta = useCallback(() => setRuta(null), [setRuta]);

  return { ruta, cargando, trazarRuta, limpiarRuta };
};

export default useRuta;
