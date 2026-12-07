import { FC, useMemo } from 'react';
import { LatLngTuple } from 'leaflet';
import { Pane, Polyline } from 'react-leaflet';

import api from '@api';

import useStore from '../../../store';
import { DISENO } from '../../../constants/diseno';

/**
 * Dibuja la red de caminos peatonales del campus.
 * Se pinta por debajo de los edificios (overlayPane = 400) y de la ruta.
 */
const CaminosLayer: FC = () => {
  const { campusId, hayRuta } = useStore(({ campusId, ruta }) => ({
    campusId,
    hayRuta: !!ruta,
  }));

  const { data: red } = api.rutas.obtenerPorCampus.useQuery(
    { campusId },
    { enabled: !!campusId, staleTime: 5 * 60_000 }
  );

  const caminos = useMemo(
    () =>
      red?.features.map(({ properties, geometry }) => ({
        id: properties._id,
        puntos: (geometry.coordinates as number[][]).map(
          ([lng, lat]) => [lat, lng] as LatLngTuple
        ),
      })) ?? [],
    [red]
  );

  if (!caminos.length) return null;

  // Con una ruta activa la red se atenúa para que la ruta destaque
  const opacidad = hayRuta ? 0.85 : 1;

  return (
    <Pane name="caminos" style={{ zIndex: 390, pointerEvents: 'none' }}>
      {/* Borde de los caminos */}
      {caminos.map(({ id, puntos }) => (
        <Polyline
          key={`borde-${id}`}
          positions={puntos}
          interactive={false}
          pathOptions={{
            color: DISENO.caminoBorde,
            weight: 11,
            opacity: opacidad,
            lineCap: 'round',
            lineJoin: 'round',
          }}
        />
      ))}
      {/* Relleno: se dibuja después para que las uniones queden limpias */}
      {caminos.map(({ id, puntos }) => (
        <Polyline
          key={`relleno-${id}`}
          positions={puntos}
          interactive={false}
          pathOptions={{
            color: DISENO.caminoRelleno,
            weight: 8,
            opacity: opacidad,
            lineCap: 'round',
            lineJoin: 'round',
          }}
        />
      ))}
    </Pane>
  );
};

export default CaminosLayer;
