import { useCallback } from 'react';

import useStore from '../store';
import { Objeto, RutaTrazada } from '../utils/types';
import { obtenerCentroide } from '../utils/functions';
import { LatLngExpression, geoJSON, latLngBounds } from 'leaflet';
import { ALTURA_BARRA_SUPERIOR, alturaHojaPx } from '../constants/diseno';
import { ZOOM_CAMPUS, ZOOM_OBJETO } from '../constants/map';

const useMapController = () => {
  const map = useStore(({ map }) => map);

  const centrarMapaAObjeto = useCallback(
    (objeto: Objeto) => {
      const { geometria } = objeto;
      const centroide = obtenerCentroide(geometria);
      map?.setView(centroide, ZOOM_OBJETO);
    },
    [map]
  );

  /**
   * Desplaza el mapa (sin cambiar el zoom) para que el lugar quede centrado en
   * la franja visible entre la barra superior y la hoja.
   */
  const enfocarLugar = useCallback(
    (objeto: Objeto) => {
      if (!map) return;
      const centroLugar = geoJSON(objeto.geometria).getBounds().getCenter();
      const { vistaLugar } = useStore.getState();
      const { y: alto } = map.getSize();

      // Centro vertical de la franja visible vs. centro del mapa
      const centroFranja = (ALTURA_BARRA_SUPERIOR + (alto - alturaHojaPx(vistaLugar))) / 2;
      const desplazamiento = alto / 2 - centroFranja;

      const zoom = map.getZoom();
      const punto = map.project(centroLugar, zoom).add([0, desplazamiento]);
      map.panTo(map.unproject(punto, zoom), {
        animate: true,
        duration: 0.5,
        easeLinearity: 0.5,
      });
    },
    [map]
  );

  /** Encuadra la ruta completa sobre la hoja compacta, dejando libre la derecha para los controles */
  const encuadrarRuta = useCallback(
    (ruta: RutaTrazada) => {
      if (!map) return;
      const bounds = latLngBounds(
        ruta.geometry.coordinates.map(([lng, lat]) => [lat, lng])
      );
      const { vistaLugar } = useStore.getState();
      map.fitBounds(bounds, {
        paddingTopLeft: [40, ALTURA_BARRA_SUPERIOR + 10],
        paddingBottomRight: [90, alturaHojaPx(vistaLugar) + 30],
        maxZoom: 20,
        animate: true,
        duration: 0.6,
        easeLinearity: 0.5,
      });
    },
    [map]
  );

  const centrarMapa = useCallback(
    (centro: LatLngExpression, zoom = ZOOM_CAMPUS) => {
      map?.setView(centro, zoom);
    },
    [map]
  );

  const cambiarZoom = useCallback(
    (zoom: number) => {
      map?.setZoom(zoom);
    },
    [map]
  );

  return {
    centrarMapaAObjeto,
    enfocarLugar,
    encuadrarRuta,
    centrarMapa,
    cambiarZoom,
  };
};

export default useMapController;
