import { CSSProperties, FC, useCallback, useEffect, useState } from "react";

import { MapContainer } from "react-leaflet/MapContainer";
import { TileLayer } from "react-leaflet/TileLayer";
import { GeoJSON } from "react-leaflet/GeoJSON";
import { Skeleton } from "@mui/material";

import { obtenerCoordenadas } from "../../../utils/functions";
import { GeoJSON as TGeoJSON } from "../../../utils/types";
import { Marker, Popup, useMap } from "react-leaflet";
import { geoJSON, DivIcon, latLngBounds, StyleFunction } from "leaflet";
import { renderToString } from "react-dom/server";

/** Caminos a dibujar sobre el mapa (FeatureCollection de LineString) */
export type CaminosGeoJSON = {
  type: "FeatureCollection";
  features: {
    type: "Feature";
    geometry: { type: "LineString"; coordinates: number[][] };
    properties: { _id: string; nombre?: string | null; distancia?: number; [k: string]: unknown };
  }[];
};

type MapProps = {
  objetos?: [];
  style?: CSSProperties;
  geojson?: TGeoJSON;
  geojsonKey?: string;
  caminos?: CaminosGeoJSON;
  /** Camino resaltado (por _id) */
  caminoResaltado?: string | null;
};

const COLOR_CAMINO = "#E65100";
const COLOR_CAMINO_RESALTADO = "#0B2F8F";

const { VITE_CENTRO_DEFAULT_MAPA: centroDefault } = import.meta.env;
const coordenadasDefault = centroDefault.split(",").map(Number);

type TMarker = {
  lat: number;
  lng: number;
  etiqueta: string;
};

const Icon = ({ nombre }: { nombre: string }) => {
  return (
    <p style={{ textAlign: "center", fontWeight: 500, margin: 0 }}>{nombre}</p>
  );
};

const MapController = ({
  geojson,
  caminos,
}: {
  geojson: TGeoJSON;
  caminos?: CaminosGeoJSON;
}) => {
  const map = useMap();

  useEffect(() => {
    const allCoordinates = geojson.features.map((feature) =>
      geoJSON(feature.geometry).getBounds().getCenter()
    );

    // Con caminos, se encuadra el objeto junto con todos sus caminos
    if (caminos?.features.length) {
      const bounds = geoJSON(geojson as never).getBounds();
      bounds.extend(geoJSON(caminos as never).getBounds());
      map.fitBounds(bounds, { padding: [24, 24], maxZoom: 20 });
      return;
    }

    const centroid = latLngBounds(allCoordinates).getCenter();
    map.setView(centroid, 22);
  }, [geojson, caminos, map]);

  return null;
};

const Map: FC<MapProps> = ({
  style,
  geojson,
  geojsonKey,
  caminos,
  caminoResaltado,
}) => {
  const [centro, setCentro] = useState<[number, number] | null>(null);
  const [markers, setMarkers] = useState<TMarker[]>([]);

  const obtenerCentro = useCallback(async () => {
    // Si se niega (o no hay) permiso de ubicación, se usa el centro por defecto
    const posicion = await Promise.resolve(obtenerCoordenadas()).catch(() => null);
    if (!posicion) return setCentro(coordenadasDefault);
    const { coords } = posicion;
    const { latitude, longitude } = coords;
    setCentro([latitude, longitude]);
  }, []);

  const onEachFeature = useCallback((feature: any) => {
    const center = geoJSON(feature.geometry).getBounds().getCenter();
    const { lat, lng } = center;
    const { properties } = feature;
    const { qgisId } = properties;
    setMarkers((prev) => [...prev, { lat, lng, etiqueta: qgisId }]);
  }, []);

  const styleFunction: StyleFunction = () => ({
    fillColor: "blue",
    color: "white",
    weight: 2,
    opacity: 1,
    fillOpacity: 0.7,
  });

  useEffect(() => {
    obtenerCentro();
  }, [obtenerCentro]);

  if (!centro)
    return <Skeleton variant="rectangular" width="100%" height={400} />;

  return (
    <MapContainer
      center={centro}
      zoom={20}
      scrollWheelZoom={false}
      style={style}
    >
      {geojson && <MapController geojson={geojson} caminos={caminos} />}
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {geojson && (
        <GeoJSON
          key={geojsonKey}
          data={geojson}
          onEachFeature={onEachFeature}
          style={styleFunction}
        />
      )}
      {caminos && caminos.features.length > 0 && (
        <GeoJSON
          key={`caminos-${caminos.features.map(({ properties }) => properties._id).join()}-${caminoResaltado ?? ""}`}
          data={caminos as never}
          style={(feature) => {
            const resaltado = feature?.properties?._id === caminoResaltado;
            return {
              color: resaltado ? COLOR_CAMINO_RESALTADO : COLOR_CAMINO,
              weight: resaltado ? 7 : 5,
              opacity: 0.95,
              lineCap: "round",
              lineJoin: "round",
            };
          }}
          onEachFeature={(feature, layer) => {
            const { nombre, distancia } = feature.properties ?? {};
            layer.bindTooltip(
              `${nombre || "Camino sin nombre"}${distancia ? ` · ${distancia} m` : ""}`,
              { sticky: true }
            );
          }}
        />
      )}
      {markers.map((marker, index) => (
        <Marker
          key={index}
          position={[marker.lat, marker.lng]}
          icon={
            new DivIcon({
              className: "custom-div-icon",
              html: renderToString(<Icon nombre={marker.etiqueta} />),
              iconSize: [20, 20],
            })
          }
        >
          <Popup>{marker.etiqueta}</Popup>
        </Marker>
      ))}
    </MapContainer>
  );
};

export default Map;
