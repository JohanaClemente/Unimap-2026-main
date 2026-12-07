import { CSSProperties, ReactNode } from 'react';

import { DivIcon, Renderer, StyleFunction } from 'leaflet';
import { MapContainer, Marker, GeoJSON, TileLayer } from 'react-leaflet';
import { Geometria, Objeto } from '../../../utils/types';

import MapController from '../MapController';
import { crearHtmlEtiqueta } from '../MarkerObjeto';
import useStore from '../../../store';

/**
 * Por defecto Leaflet solo dibuja los vectores (edificios, caminos, ruta) del
 * área visible + 10%, y lo demás aparece de golpe al terminar cada movimiento.
 * El campus es pequeño, así que se dibuja un área mucho mayor a la visible para
 * que no haya "cargado" al desplazarse o hacer zoom. Aplica a todos los panes.
 */
(Renderer.prototype.options as { padding: number }).padding = 2;

/** Cache de íconos: recrearlos en cada render hace parpadear los marcadores */
const cacheIconos = new Map<string, DivIcon>();

function obtenerIcono(objeto: Objeto, seleccionado: boolean) {
  const clave = `${objeto._id}|${objeto.nombreCorto ?? objeto.nombre}|${seleccionado}`;
  let icono = cacheIconos.get(clave);
  if (!icono) {
    icono = new DivIcon({
      html: crearHtmlEtiqueta(objeto, seleccionado),
      className: `etiqueta-lugar${seleccionado ? ' etiqueta-lugar--seleccionada' : ''}`,
      // La píldora se centra con CSS; el ícono en sí no ocupa espacio
      iconSize: [0, 0],
    });
    cacheIconos.set(clave, icono);
  }
  return icono;
}

type MapProps = {
  style: CSSProperties;
  center: { lat: number; lng: number };
  geojson?: any;
  onClick?: (objeto: Objeto, geometria: Geometria) => void;
  styleFunction?: StyleFunction;
  marcadores?: Objeto[];
  onEachFeature?: (feature: any, layer: any) => void;
  children?: ReactNode;
};

function Mapa({
  style,
  center,
  geojson,
  onClick,
  styleFunction,
  marcadores,
  onEachFeature,
  children,
}: MapProps) {
  const boundsOffset = 0.004;
  const seleccionadoId = useStore(({ objetoSeleccionado }) => objetoSeleccionado?._id);

  return (
    <MapContainer
      id="mapa"
      style={style}
      center={center}
      zoom={18}
      scrollWheelZoom={false}
      zoomControl={false}
      maxBounds={[
        [center.lat - boundsOffset, center.lng - boundsOffset],
        [center.lat + boundsOffset, center.lng + boundsOffset],
      ]}
      maxBoundsViscosity={1.0}
    >
      <MapController />
      {/* Mapa base de OpenStreetMap; dentro del campus lo cubre el polígono del campus */}
      <TileLayer
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        className="tiles-osm"
        maxNativeZoom={19}
        maxZoom={22}
        keepBuffer={6}
      />
      {geojson && (
        <GeoJSON
          key={JSON.stringify(geojson)}
          data={geojson}
          onEachFeature={onEachFeature}
          style={styleFunction}
        />
      )}
      {marcadores?.filter(({ centroide }) => !!centroide).map((objeto) => (
        <Marker
          key={objeto._id}
          position={objeto.centroide!}
          eventHandlers={{
            click: () =>
              onClick && !objeto.onClick
                ? onClick(objeto, objeto.geometria)
                : null,
          }}
          icon={obtenerIcono(objeto, objeto._id === seleccionadoId)}
          zIndexOffset={objeto._id === seleccionadoId ? 1000 : 0}
        />
      ))}
      {children}
    </MapContainer>
  );
}

Mapa.defaultProps = {
  style: {
    width: '100%',
    height: '100%',
  },
  center: { lat: 0, lng: 0 },
  geojson: null,
  onClick: undefined,
  styleFunction: undefined,
  marcadores: [],
};

export default Mapa;
