import { useCallback, useMemo, useRef } from 'react';
import { StyleFunction } from 'leaflet';

import { Box, IconButton, Stack } from '@mui/material';
import { PersonOutline } from '@mui/icons-material';
import { GeoJSON, Pane } from 'react-leaflet';

import Categorias from './components/Categorias';
import Mapa from '../../components/map/Mapa';
import SearchField, { ItemBusqueda } from './components/SearchField';
import Swipeable from './components/Swipeable';
import ControlesObjeto from './components/ControlesObjeto';
import UserModal from '../../components/session/UserModal';

import api from '@api';

import useStore from '../../store';
import useObjetos from '../../hooks/useObjetos';
import useSwipableController from '../../hooks/useSwipableController';
import useMapController from '../../hooks/useMapController';
import useSession from '../../hooks/useSession';
import useRuta from '../../hooks/useRuta';
import { Categoria, Geometria, Objeto } from '../../utils/types';
import {
  crearFeaturesDesdeGeometria,
  crearFeaturesDesdeObjetos,
  crearGeoJson,
  obtenerCentroide,
} from '../../utils/functions';
import { SwipeableTypes } from '../../constants/swipeable-types';
import { ZOOM_CAMPUS } from '../../constants/map';
import UserMarker from './components/UserMarker';
import ControlesMapa from './components/ControlesMapa';
import { DISENO, idDegradado, obtenerEstiloCategoria } from '../../constants/diseno';
import DegradadosMapa from '../../components/map/DegradadosMapa';
import RutaLayer from '../../components/map/RutaLayer';
import { formatearNombre } from '../../components/map/MarkerObjeto';
import CaminosLayer from '../../components/map/CaminosLayer';

function Home() {
  const { user } = useSession();

  const {
    objetoSeleccionado,
    vistaLugar,
    setVistaLugar,
    setInteriorSeleccionadoId,
    setPisoSeleccionado,
  } = useStore((s) => ({
    objetoSeleccionado: s.objetoSeleccionado,
    vistaLugar: s.vistaLugar,
    setVistaLugar: s.setVistaLugar,
    setInteriorSeleccionadoId: s.setInteriorSeleccionadoId,
    setPisoSeleccionado: s.setPisoSeleccionado,
  }));
  const objetoSeleccionadoId = objetoSeleccionado?._id;

  const { setObjetoSeleccionado, setCampusId, setBusqueda, setUserModalOpen } =
    useStore(
      ({
        setObjetoSeleccionado,
        setCampusId,
        setBusqueda,
        setUserModalOpen,
      }) => ({
        setObjetoSeleccionado,
        setCampusId,
        setBusqueda,
        setUserModalOpen,
      })
    );

  const { data: campus } = api.campus.obtenerPorSubdominio.useQuery(
    {},
    {
      staleTime: Infinity,
      cacheTime: Infinity,
      onSuccess({ _id }) {
        setCampusId(_id);
      },
    }
  );

  const { data: categorias } = api.categorias.obtenerTodos.useQuery(
    { habilitado: true },
    {
      enabled: !!campus,
    }
  );

  const {
    categoria,
    objetos,
    objetosPorId,
    objetosEnCapa,
    objetosEnCapaPorId,
    setCategoria,
  } = useObjetos(campus?._id);

  const {
    abrirSwipeableObjeto,
    cerrarSwipeable,
    seleccionarItemBusqueda,
    abrirSwipeable,
  } = useSwipableController();

  const { enfocarLugar, cambiarZoom } = useMapController();

  const { trazarRuta, limpiarRuta } = useRuta();

  const centro = useMemo(() => {
    if (!campus) return { lat: 0, lng: 0 };
    return obtenerCentroide(campus.geometria);
  }, [campus]);

  const cerrarObjeto = useCallback(() => {
    setObjetoSeleccionado(null);
    setInteriorSeleccionadoId(null);
    setPisoSeleccionado(1);
    cerrarSwipeable();
    limpiarRuta();
    cambiarZoom(ZOOM_CAMPUS);
  }, [
    setObjetoSeleccionado,
    setInteriorSeleccionadoId,
    setPisoSeleccionado,
    cerrarSwipeable,
    limpiarRuta,
    cambiarZoom,
  ]);

  const featureCampus = useMemo(
    () =>
      campus
        ? crearFeaturesDesdeGeometria([campus!.geometria!], {
            onClick: cerrarObjeto,
            style: {
              color: DISENO.campusBorde,
              weight: 2,
              fillColor: 'url(#grad-campus)',
              fillOpacity: 1,
              lineJoin: 'round',
            },
            _id: campus._id,
          })
        : null,
    [campus, cerrarObjeto]
  );

  const geojsonCampus = useMemo(
    () => (featureCampus ? crearGeoJson(featureCampus) : null),
    [featureCampus]
  );

  const geojson = useMemo(() => {
    if (!objetos?.length) return null;
    // Solo los lugares raíz: los espacios interiores se muestran en el croquis
    const raiz = (objetos as Objeto[]).filter(({ pertenece }) => !pertenece);
    return crearGeoJson(crearFeaturesDesdeObjetos(raiz));
  }, [objetos]);

  const handleObjetoClick = useCallback(
    (objeto: Objeto, geometria: Geometria) => {
      // Si es un espacio interior (aula, oficina...), se abre su edificio con
      // el espacio seleccionado en el croquis y en su piso.
      const edificio = objeto.pertenece ? objetosPorId.get(objeto.pertenece) : undefined;
      const lugar = edificio ?? { ...objeto, geometria };

      setObjetoSeleccionado(lugar);
      setInteriorSeleccionadoId(edificio ? objeto._id : null);
      setPisoSeleccionado(edificio ? objeto.pertenecePiso ?? 1 : 1);
      // La hoja abre compacta; el croquis se ve al expandirla
      setVistaLugar('ruta');
      abrirSwipeableObjeto();
      setBusqueda('');
      // Solo se desplaza el mapa (sin zoom); la ruta se calcula en segundo plano
      enfocarLugar(lugar);
      trazarRuta(lugar._id);
    },
    [
      objetosPorId,
      setObjetoSeleccionado,
      setInteriorSeleccionadoId,
      setPisoSeleccionado,
      setVistaLugar,
      abrirSwipeableObjeto,
      setBusqueda,
      enfocarLugar,
      trazarRuta,
    ]
  );

  const handleCategoriaClick = useCallback(
    ({ _id }: Categoria) => {
      setCategoria((prev) => (prev === _id ? '' : _id));
    },
    [setCategoria]
  );

  const styleFunction: StyleFunction = (feature) => {
    if (!feature) return {};

    const { _id, style, categoria } = feature.properties as Objeto;

    if (!objetosEnCapaPorId.has(_id) && _id !== campus?._id) {
      return {
        color: 'transparent',
        fillColor: 'transparent',
        fillOpacity: 0,
        interactive: false,
      };
    }

    if (style) return style;

    const estilo = obtenerEstiloCategoria(categoria?._id);
    const seleccionado = _id === objetoSeleccionadoId;
    // Los edificios "base" seleccionados se aclaran; los de color conservan su color
    const degradado =
      seleccionado && !estilo.punto ? 'grad-seleccionado' : idDegradado(categoria?._id);

    return {
      color: seleccionado ? DISENO.azulMarino : estilo.borde,
      weight: seleccionado ? 2.5 : 1.2,
      fillColor: `url(#${degradado})`,
      fillOpacity: 1,
      lineJoin: 'round',
    };
  };

  /** Costado de los bloques (efecto 2.5D): misma forma, desplazada hacia abajo */
  const estiloLado: StyleFunction = (feature) => {
    const { _id, categoria } = (feature?.properties ?? {}) as Objeto;
    if (!objetosEnCapaPorId.has(_id)) {
      return { stroke: false, fillOpacity: 0 };
    }
    const { lado } = obtenerEstiloCategoria(categoria?._id);
    return {
      color: lado,
      weight: 1.2,
      fillColor: lado,
      fillOpacity: 1,
      lineJoin: 'round',
    };
  };

  // Los eventos del GeoJSON se asignan una sola vez al montarse la capa, así que
  // se leen los valores actuales desde una ref en el momento del clic.
  const clickRef = useRef({ objetosEnCapaPorId, handleObjetoClick, cerrarObjeto });
  clickRef.current = { objetosEnCapaPorId, handleObjetoClick, cerrarObjeto };

  const onEachFeature = useCallback((feature: any, layer: any) => {
    const { onClick, _id } = feature.properties as Objeto;

    layer.on('click', () => {
      if (onClick) return onClick();
      const actual = clickRef.current;
      if (!actual.objetosEnCapaPorId.has(_id)) return;
      actual.handleObjetoClick(feature.properties as Objeto, feature.geometry);
    });
  }, []);

  const handleSeleccionBusqueda = useCallback(
    (item: ItemBusqueda | null) => {
      seleccionarItemBusqueda(item);
      if (item?.tipo === 'objeto') {
        const objeto = objetosPorId.get(item._id);
        if (objeto) handleObjetoClick(objeto, objeto.geometria);
      }
    },
    [handleObjetoClick, objetosPorId, seleccionarItemBusqueda]
  );

  const handleObjetoSeleccionadoSwipeable = useCallback(
    (id: string) => {
      const objeto = objetosPorId.get(id)!;
      handleObjetoClick(objeto, objeto.geometria);
    },
    [handleObjetoClick, objetosPorId]
  );

  const handleAvatarClick = useCallback(() => {
    if (!user) {
      return setUserModalOpen(true);
    }
    abrirSwipeable(SwipeableTypes.Usuario, null);
  }, [user, setUserModalOpen, abrirSwipeable]);

  return (
    <>
      <DegradadosMapa />
      <UserModal />
      <Swipeable onObjetoSeleccionado={handleObjetoSeleccionadoSwipeable} />
      <Box sx={{ width: '100vw', height: '100svh', position: 'relative' }}>
        {campus && centro && (
          <Mapa
            center={centro}
            geojson={geojson}
            onClick={handleObjetoClick}
            onEachFeature={onEachFeature}
            styleFunction={styleFunction}
            marcadores={objetosEnCapa}
            style={{
              width: '100%',
              height: '100%',
              position: 'absolute',
              zIndex: 0,
            }}
          >
            {/* El campus va en su propio pane, debajo de los caminos (390) y los
                edificios (400), con relleno opaco para tapar el mapa base */}
            {geojsonCampus && (
              <Pane name="campus" style={{ zIndex: 380 }}>
                <GeoJSON
                  data={geojsonCampus as any}
                  style={(f) => f?.properties.style}
                  eventHandlers={{ click: () => clickRef.current.cerrarObjeto() }}
                />
              </Pane>
            )}
            <UserMarker />
            <CaminosLayer />
            {geojson && (
              <Pane name="edificios-lado" className="pane-edificios-lado" style={{ zIndex: 395 }}>
                <GeoJSON
                  key={`lado-${objetos.length}`}
                  data={geojson as any}
                  style={estiloLado}
                  interactive={false}
                />
              </Pane>
            )}
            <RutaLayer />
          </Mapa>
        )}
        {/* Barra superior: búsqueda, usuario y categorías */}
        <Stack
          gap={1.5}
          pt={2}
          sx={{
            position: 'absolute',
            inset: '0 0 auto 0',
            zIndex: 1,
            pointerEvents: 'none',
            '& > *': { pointerEvents: 'auto' },
          }}
        >
          <Stack direction="row" gap={1.5} alignItems="center" px={2}>
            <SearchField
              onChange={handleSeleccionBusqueda}
              valor={objetoSeleccionado ? formatearNombre(objetoSeleccionado.nombre) : ''}
            />
            <IconButton
              id="avatar"
              onClick={handleAvatarClick}
              aria-label="Usuario"
              sx={{
                flexShrink: 0,
                width: 52,
                height: 52,
                bgcolor: 'common.white',
                boxShadow: DISENO.sombra,
                color: DISENO.texto,
                '&:hover': { bgcolor: 'common.white' },
              }}
            >
              <PersonOutline />
            </IconButton>
          </Stack>
          <Categorias
            categorias={categorias as Categoria[]}
            value={categoria}
            onChange={handleCategoriaClick}
          />
          <Box px={2} sx={{ pointerEvents: 'none', '& > *': { pointerEvents: 'auto' } }}>
            <ControlesObjeto onClose={cerrarObjeto} />
          </Box>
        </Stack>

        {/* Con la hoja de detalle abierta los controles quedarían tapados */}
        {(!objetoSeleccionadoId || vistaLugar === 'ruta') && (
          <ControlesMapa elevado={!!objetoSeleccionadoId} />
        )}
      </Box>
    </>
  );
}

export default Home;
