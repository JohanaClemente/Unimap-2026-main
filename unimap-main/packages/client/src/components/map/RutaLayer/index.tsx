import { FC, useMemo } from 'react';
import { LatLngTuple } from 'leaflet';
import { CircleMarker, Pane, Polyline } from 'react-leaflet';

import useStore from '../../../store';
import { DISENO } from '../../../constants/diseno';

/**
 * Ruta trazada: línea punteada azul marino animada, por encima de los edificios.
 * El inicio lo marca el marcador del usuario; solo si el origen fue simulado
 * (usuario fuera del campus) se dibuja un punto de inicio.
 */
const RutaLayer: FC = () => {
  const ruta = useStore(({ ruta }) => ruta);

  const puntos = useMemo<LatLngTuple[]>(
    () => ruta?.geometry.coordinates.map(([lng, lat]) => [lat, lng]) ?? [],
    [ruta]
  );

  if (puntos.length < 2) return null;

  return (
    <Pane name="rutas" style={{ zIndex: 450 }}>
      <Polyline
        positions={puntos}
        interactive={false}
        pathOptions={{
          color: DISENO.azulMarino,
          weight: 4,
          lineCap: 'round',
          lineJoin: 'round',
          dashArray: '8 8',
          className: 'ruta-animada',
        }}
      />
      {ruta?.properties.origenSimulado && (
        <CircleMarker
          center={puntos[0]}
          radius={7}
          interactive={false}
          pathOptions={{ color: '#fff', weight: 3, fillColor: DISENO.azulMarino, fillOpacity: 1 }}
        />
      )}
    </Pane>
  );
};

export default RutaLayer;
