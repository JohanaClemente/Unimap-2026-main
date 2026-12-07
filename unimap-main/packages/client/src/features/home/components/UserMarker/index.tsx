import { FC } from 'react';

import { DivIcon } from 'leaflet';
import { Marker } from 'react-leaflet';

import useCurrentPosition from '../../../../hooks/useCurrentPosition';

/** Punto azul marino con halo; se centra con CSS (ver .marcador-usuario) */
const iconoUsuario = new DivIcon({
  className: 'marcador-usuario',
  html: '<div class="marcador-usuario__halo"></div><div class="marcador-usuario__punto"></div>',
  iconSize: [0, 0],
});

const UserMarker: FC = () => {
  const position = useCurrentPosition();

  if (!position) return null;

  const { latitude, longitude } = position;

  return (
    <Marker
      position={{ lat: latitude, lng: longitude }}
      icon={iconoUsuario}
      interactive={false}
      zIndexOffset={2000}
    />
  );
};

export default UserMarker;
