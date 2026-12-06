import { FC, useMemo } from 'react';
import { LatLngTuple } from 'leaflet';
import { CircleMarker, Pane, Polyline } from 'react-leaflet';

import useStore from '../../../store';
import { PALETA } from '../../../constants/paleta';

const RutaLayer: FC = () => {
  const ruta = useStore(({ ruta }) => ruta);

  const puntos = useMemo<LatLngTuple[]>(
    () => ruta?.geometry.coordinates.map(([lng, lat]) => [lat, lng]) ?? [],
    [ruta]
  );

  return (
    <Pane name="rutas" style={{ zIndex: 450 }}>
      {puntos.length > 1 && (
        <>
          {/* Borde */}
          <Polyline
            positions={puntos}
            pathOptions={{ color: '#fff', weight: 10, opacity: 0.9, lineCap: 'round', lineJoin: 'round' }}
            interactive={false}
          />
          <Polyline
            positions={puntos}
            pathOptions={{
              color: PALETA.primary.main,
              weight: 6,
              lineCap: 'round',
              lineJoin: 'round',
              dashArray: '12 10',
              className: 'ruta-animada',
            }}
            interactive={false}
          />
          <CircleMarker
            center={puntos[0]}
            radius={7}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#2e7d32', fillOpacity: 1 }}
          />
          <CircleMarker
            center={puntos[puntos.length - 1]}
            radius={9}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#d32f2f', fillOpacity: 1 }}
          />
        </>
      )}
    </Pane>
  );
};

export default RutaLayer;
