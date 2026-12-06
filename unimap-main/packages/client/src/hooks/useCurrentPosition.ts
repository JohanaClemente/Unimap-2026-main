import { useCallback, useEffect, useState } from "react";

import { UBICACION_PRUEBA } from "../constants/map";

type Coords = Pick<GeolocationCoordinates, 'latitude' | 'longitude' | 'heading'>;

const posicionPrueba: Coords | null = UBICACION_PRUEBA
  ? { latitude: UBICACION_PRUEBA.lat, longitude: UBICACION_PRUEBA.lng, heading: null }
  : null;

const useCurrentPosition = () => {
  const [position, setPosition] = useState<Coords | null>(posicionPrueba);

  const onPositionChange: PositionCallback = useCallback((position) => {
    const { coords } = position;
    setPosition(coords);
  }, []);

  const onPositionError: PositionErrorCallback = useCallback((error) => {
    console.log(error)
  }, []);

  useEffect(() => {
    if (posicionPrueba) return;
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(onPositionChange, onPositionError);
    return () => navigator.geolocation.clearWatch(watchId);
  }, [onPositionChange, onPositionError]);

  return position;
};

export default useCurrentPosition;
