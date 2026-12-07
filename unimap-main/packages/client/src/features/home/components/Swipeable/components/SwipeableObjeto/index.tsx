import { FC, useEffect, useMemo, useState } from 'react';

import {
  Box,
  Button,
  ButtonBase,
  Chip,
  CircularProgress,
  Divider,
  Icon,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { ChevronRight, DirectionsWalk, ExpandLess } from '@mui/icons-material';

import api from '@api';

import ImagenesObjeto from '../../../../../../components/ui/ImagenesObjeto';
import { formatearNombre } from '../../../../../../components/map/MarkerObjeto';

import useStore from '../../../../../../store';
import useRuta from '../../../../../../hooks/useRuta';
import useMapController from '../../../../../../hooks/useMapController';
import { ALTURA_HOJA, DISENO } from '../../../../../../constants/diseno';
import { Objeto } from '../../../../../../utils/types';
import {
  Croquis,
  construirCroquis,
  etiquetaCategoria,
  nombreInterior,
  nombrePiso,
} from '../../../../../../utils/croquis';

const formatearDistancia = (metros: number) =>
  metros >= 1000 ? `${(metros / 1000).toFixed(1)} km` : `${metros} m`;

const formatearDuracion = (segundos: number) =>
  `${Math.max(1, Math.round(segundos / 60))} min`;

/* -------------------------------------------------------------------------- */

type EspacioProps = {
  objeto: Objeto;
  seleccionado: boolean;
  onClick: () => void;
};

/** Casilla de un espacio en el croquis */
const Espacio: FC<EspacioProps> = ({ objeto, seleccionado, onClick }) => (
  <ButtonBase
    onClick={onClick}
    sx={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      justifyContent: 'flex-start',
      minWidth: 0,
      px: 1.25,
      py: 1,
      borderRadius: 1.5,
      border: '1px solid',
      borderColor: seleccionado ? DISENO.azulMarino : '#C9CEDF',
      bgcolor: seleccionado ? DISENO.azulMarino : 'common.white',
      color: seleccionado ? 'common.white' : DISENO.texto,
      textAlign: 'left',
      transition: 'background-color 0.15s, border-color 0.15s',
    }}
  >
    <Typography
      fontFamily="monospace"
      fontSize={13}
      lineHeight={1.3}
      sx={{ opacity: seleccionado ? 0.85 : 0.7 }}
      noWrap
      maxWidth="100%"
    >
      {etiquetaCategoria(objeto.categoria?._id, objeto.categoria?.nombre)}
    </Typography>
    <Typography
      fontSize={13}
      fontWeight={700}
      lineHeight={1.3}
      maxWidth="100%"
      sx={{
        display: '-webkit-box',
        WebkitLineClamp: 2,
        WebkitBoxOrient: 'vertical',
        overflow: 'hidden',
        wordBreak: 'break-word',
      }}
    >
      {nombreInterior(objeto.nombre)}
    </Typography>
  </ButtonBase>
);

type FilaCroquisProps = {
  espacios: Objeto[];
  seleccionadoId: string | null;
  onSeleccionar: (id: string) => void;
};

const FilaCroquis: FC<FilaCroquisProps> = ({ espacios, seleccionadoId, onSeleccionar }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 0.75 }}>
    {espacios.map((objeto) => (
      <Espacio
        key={objeto._id}
        objeto={objeto}
        seleccionado={objeto._id === seleccionadoId}
        onClick={() => onSeleccionar(objeto._id)}
      />
    ))}
  </Box>
);

const Pasillo: FC<{ extremos: [string, string] }> = ({ extremos }) => (
  <Stack
    direction="row"
    justifyContent="space-between"
    sx={{ my: 1, px: 1.25, py: 0.75, borderRadius: 1.5, bgcolor: '#E8EAF4' }}
  >
    {[extremos[0], 'Pasillo central', extremos[1]].map((texto) => (
      <Typography key={texto} fontSize={13} color="text.secondary">
        {texto}
      </Typography>
    ))}
  </Stack>
);

/* -------------------------------------------------------------------------- */

/**
 * Hoja de detalle del lugar seleccionado: croquis esquemático por piso,
 * lista de espacios y acceso a la ruta.
 */
const SwipeableObjeto: FC = () => {
  const {
    objeto,
    objetosPorId,
    pisoSeleccionado = 1,
    setPisoSeleccionado,
    interiorSeleccionadoId,
    setInteriorSeleccionadoId,
    vistaLugar,
    setVistaLugar,
  } = useStore((s) => ({
    objeto: s.objetoSeleccionado,
    objetosPorId: s.objetosPorId,
    pisoSeleccionado: s.pisoSeleccionado,
    setPisoSeleccionado: s.setPisoSeleccionado,
    interiorSeleccionadoId: s.interiorSeleccionadoId,
    setInteriorSeleccionadoId: s.setInteriorSeleccionadoId,
    vistaLugar: s.vistaLugar,
    setVistaLugar: s.setVistaLugar,
  }));

  const { ruta, trazarRuta, cargando } = useRuta();
  const { enfocarLugar, encuadrarRuta } = useMapController();
  const [filtro, setFiltro] = useState('');

  // Íconos de las categorías (misma consulta que la barra de categorías: viene de caché)
  const { data: categorias } = api.categorias.obtenerTodos.useQuery({ habilitado: true });
  const iconoPorCategoria = useMemo(
    () => new Map(categorias?.map(({ _id, icono }) => [_id, icono])),
    [categorias]
  );

  const interiores = useMemo(
    () =>
      objeto
        ? Object.values(objetosPorId).filter(({ pertenece }) => pertenece === objeto._id)
        : [],
    [objeto, objetosPorId]
  );

  const totalPisos = useMemo(
    () =>
      Math.max(
        objeto?.pisos ?? 1,
        ...interiores.map(({ pertenecePiso }) => pertenecePiso ?? 1)
      ),
    [objeto, interiores]
  );

  const interioresPiso = useMemo(
    () => interiores.filter(({ pertenecePiso = 1 }) => pertenecePiso === pisoSeleccionado),
    [interiores, pisoSeleccionado]
  );

  const croquis: Croquis | null = useMemo(
    () => (objeto && interioresPiso.length ? construirCroquis(objeto, interioresPiso) : null),
    [objeto, interioresPiso]
  );

  // Filtros por categoría de los espacios del piso
  const filtros = useMemo(() => {
    const conteo = new Map<string, { nombre: string; total: number }>();
    interioresPiso.forEach(({ categoria }) => {
      if (!categoria) return;
      const actual = conteo.get(categoria._id) ?? { nombre: categoria.nombre, total: 0 };
      actual.total += 1;
      conteo.set(categoria._id, actual);
    });
    return [...conteo.entries()].map(([id, valor]) => ({ id, ...valor }));
  }, [interioresPiso]);

  // Lista en el mismo orden del croquis (norte y luego sur)
  const lista = useMemo(() => {
    const ordenados = croquis ? [...croquis.norte, ...croquis.sur] : [];
    return filtro ? ordenados.filter(({ categoria }) => categoria?._id === filtro) : ordenados;
  }, [croquis, filtro]);

  useEffect(() => setFiltro(''), [objeto?._id, pisoSeleccionado]);

  if (!objeto) return null;

  const { nombre, descripcion, categoria, servicios = [], urlImagenes = [] } = objeto;
  const rutaActual = ruta?.properties.destinoId === objeto._id ? ruta : null;
  const expandida = vistaLugar === 'detalle';
  const alaSeleccionada = interiorSeleccionadoId
    ? croquis?.alaPorId.get(interiorSeleccionadoId)
    : undefined;

  const seleccionarInterior = (id: string) =>
    setInteriorSeleccionadoId(id === interiorSeleccionadoId ? null : id);

  /** Cambia entre hoja compacta y expandida, manteniendo el lugar a la vista (sin zoom) */
  const cambiarVista = (vista: 'detalle' | 'ruta') => {
    setVistaLugar(vista);
    enfocarLugar(objeto);
  };

  /** Compacta la hoja y muestra la ruta completa en el mapa */
  const handleComoLlegar = async () => {
    setVistaLugar('ruta');
    let rutaLugar = rutaActual;
    if (!rutaLugar && (await trazarRuta(objeto._id))) {
      rutaLugar = useStore.getState().ruta;
    }
    if (rutaLugar) encuadrarRuta(rutaLugar);
  };

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'fixed',
        left: ALTURA_HOJA.margen,
        right: ALTURA_HOJA.margen,
        bottom: ALTURA_HOJA.margen,
        zIndex: 2,
        mx: 'auto',
        maxWidth: 600,
        height: expandida ? `${ALTURA_HOJA.detalle * 100}svh` : ALTURA_HOJA.ruta,
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '24px',
        // Vidrio esmerilado: blanco translúcido con un toque lavanda abajo
        background:
          'linear-gradient(180deg, rgba(255,255,255,0.82) 0%, rgba(240,242,253,0.86) 100%)',
        backdropFilter: 'blur(16px) saturate(1.4)',
        WebkitBackdropFilter: 'blur(16px) saturate(1.4)',
        border: '1px solid rgba(255,255,255,0.7)',
        boxShadow: '0 10px 30px rgba(30, 45, 110, 0.18)',
        transition: 'height 0.3s ease',
        overflow: 'hidden',
        animation: 'subirHoja 0.3s ease-out',
        '@keyframes subirHoja': {
          from: { transform: 'translateY(40px)', opacity: 0 },
          to: { transform: 'translateY(0)', opacity: 1 },
        },
      }}
    >
      {/* Asa: alterna entre detalle y vista de ruta */}
      <ButtonBase
        onClick={() => cambiarVista(expandida ? 'ruta' : 'detalle')}
        aria-label={expandida ? 'Contraer' : 'Expandir'}
        sx={{ alignSelf: 'center', mt: 1, mb: 1, px: 2, py: 0.75, borderRadius: 1 }}
      >
        <Box sx={{ width: 36, height: 4, borderRadius: 2, bgcolor: '#D5D8E0' }} />
      </ButtonBase>

      {/* Encabezado */}
      <Stack direction="row" justifyContent="space-between" gap={2} px={2.5}>
        {/* Miniatura de la foto en la hoja compacta: abre la vista completa */}
        {!expandida && urlImagenes.length > 0 && (
          <ButtonBase
            onClick={() => cambiarVista('detalle')}
            aria-label="Ver fotos"
            sx={{ flexShrink: 0, width: 64, height: 64, borderRadius: 3, overflow: 'hidden' }}
          >
            <img
              src={urlImagenes[0]}
              alt=""
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          </ButtonBase>
        )}
        <Stack gap={0.75} minWidth={0} flex={1}>
          <Stack direction="row" gap={1} alignItems="center" minWidth={0}>
            {categoria?.nombre && (
              <Chip
                label={categoria.nombre}
                size="small"
                sx={{ bgcolor: DISENO.lavanda, color: DISENO.azulMarino, fontWeight: 600 }}
              />
            )}
            <Typography variant="body2" color="text.secondary" noWrap>
              {totalPisos} {totalPisos === 1 ? 'nivel' : 'niveles'} ·{' '}
              {nombrePiso(pisoSeleccionado, totalPisos)}
            </Typography>
          </Stack>
          <Typography variant="h4" fontWeight={700} lineHeight={1.15} noWrap>
            {formatearNombre(nombre)}
          </Typography>
        </Stack>

        <Stack alignItems="flex-end" flexShrink={0} minHeight={44}>
          {cargando && !rutaActual ? (
            <CircularProgress size={20} sx={{ mt: 1 }} />
          ) : (
            rutaActual && (
              <>
                <Typography variant="h6" fontWeight={700} color={DISENO.azulMarino} lineHeight={1.2}>
                  {formatearDuracion(rutaActual.properties.duracion)}
                </Typography>
                <Typography variant="body2" color="text.secondary" fontFamily="monospace">
                  {formatearDistancia(rutaActual.properties.distancia)}
                </Typography>
              </>
            )
          )}
        </Stack>
      </Stack>

      {/* Contenido desplazable */}
      {expandida && (
        <Box sx={{ flex: 1, overflow: 'auto', px: 2.5, pt: 2, pb: 1 }}>
          {/* Fotos del lugar */}
          {urlImagenes.length > 0 && (
            <Box mb={2}>
              <ImagenesObjeto imagenes={urlImagenes} />
            </Box>
          )}

          {/* Croquis */}
          <Box
            sx={{
              p: 2,
              borderRadius: 4,
              bgcolor: 'rgba(255,255,255,0.6)',
              border: `1px solid ${DISENO.lavandaBorde}`,
            }}
          >
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1.5}>
              <Typography
                fontSize={13}
                fontWeight={600}
                letterSpacing={0.6}
                color="text.secondary"
                textTransform="uppercase"
              >
                Croquis · {nombrePiso(pisoSeleccionado, totalPisos)}
              </Typography>
              {alaSeleccionada && (
                <Typography fontSize={14} fontWeight={600} color={DISENO.azulMarino}>
                  {alaSeleccionada}
                </Typography>
              )}
            </Stack>

            {totalPisos > 1 && (
              <Stack direction="row" gap={0.75} mb={1.5}>
                {Array.from({ length: totalPisos }, (_, i) => i + 1).map((piso) => (
                  <Chip
                    key={piso}
                    label={nombrePiso(piso, totalPisos)}
                    size="small"
                    onClick={() => {
                      setPisoSeleccionado(piso);
                      setInteriorSeleccionadoId(null);
                    }}
                    sx={{
                      fontWeight: 600,
                      bgcolor: piso === pisoSeleccionado ? DISENO.azulMarino : 'common.white',
                      color: piso === pisoSeleccionado ? 'common.white' : DISENO.texto,
                      border: `1px solid ${piso === pisoSeleccionado ? DISENO.azulMarino : DISENO.lavandaBorde}`,
                      '&:hover': {
                        bgcolor: piso === pisoSeleccionado ? DISENO.azulMarinoHover : '#F6F7FB',
                      },
                    }}
                  />
                ))}
              </Stack>
            )}

            {croquis ? (
              <>
                {croquis.norte.length > 0 && (
                  <FilaCroquis
                    espacios={croquis.norte}
                    seleccionadoId={interiorSeleccionadoId}
                    onSeleccionar={seleccionarInterior}
                  />
                )}
                <Pasillo extremos={croquis.extremos} />
                {croquis.sur.length > 0 && (
                  <FilaCroquis
                    espacios={croquis.sur}
                    seleccionadoId={interiorSeleccionadoId}
                    onSeleccionar={seleccionarInterior}
                  />
                )}
              </>
            ) : (
              <Typography variant="body2" color="text.secondary">
                Aún no hay croquis de este piso.
              </Typography>
            )}
          </Box>

          {/* Filtros */}
          {filtros.length > 0 && (
            <Stack
              direction="row"
              gap={0.75}
              mt={2}
              overflow="auto"
              sx={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}
            >
              {[{ id: '', nombre: 'Todos', total: interioresPiso.length }, ...filtros].map(
                ({ id, nombre: nombreFiltro, total }) => (
                  <Chip
                    key={id || 'todos'}
                    label={`${nombreFiltro} (${total})`}
                    onClick={() => setFiltro(id)}
                    sx={{
                      flexShrink: 0,
                      fontWeight: 600,
                      bgcolor: filtro === id ? '#DCE1FA' : DISENO.lavanda,
                      color: filtro === id ? DISENO.azulMarino : DISENO.texto,
                    }}
                  />
                )
              )}
            </Stack>
          )}

          {/* Lista de espacios */}
          <Stack mt={1} divider={<Divider flexItem />}>
            {lista.map((espacio) => {
              const seleccionado = espacio._id === interiorSeleccionadoId;
              return (
                <ButtonBase
                  key={espacio._id}
                  onClick={() => seleccionarInterior(espacio._id)}
                  sx={{ py: 1.5, gap: 2, justifyContent: 'flex-start', textAlign: 'left', borderRadius: 1 }}
                >
                  <Box
                    sx={{
                      width: 40,
                      height: 40,
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: 2,
                      bgcolor: seleccionado ? '#DCE1FA' : DISENO.lavanda,
                      color: DISENO.azulMarino,
                    }}
                  >
                    <Icon fontSize="small">
                      {iconoPorCategoria.get(espacio.categoria?._id) ?? 'meeting_room'}
                    </Icon>
                  </Box>
                  <Stack flex={1} minWidth={0}>
                    <Typography fontSize={16} noWrap>
                      {formatearNombre(espacio.nombre)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" noWrap>
                      {[croquis?.alaPorId.get(espacio._id), espacio.categoria?.nombre, espacio.descripcion]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Stack>
                  {seleccionado ? (
                    <Chip
                      label="Seleccionado"
                      size="small"
                      sx={{ bgcolor: DISENO.lavanda, color: DISENO.azulMarino, fontWeight: 600 }}
                    />
                  ) : (
                    <ChevronRight sx={{ color: 'text.secondary' }} />
                  )}
                </ButtonBase>
              );
            })}
          </Stack>

          {/* Información adicional del lugar */}
          {descripcion && (
            <Typography variant="body2" color="text.secondary" mt={2}>
              {descripcion}
            </Typography>
          )}
          {servicios.length > 0 && (
            <Stack gap={1} mt={2}>
              <Typography variant="subtitle1" fontWeight={700}>
                Servicios
              </Typography>
              <Stack direction="row" gap={1} flexWrap="wrap">
                {servicios.map((servicio) => (
                  <Chip key={servicio._id} label={servicio.nombre} sx={{ bgcolor: DISENO.lavanda }} />
                ))}
              </Stack>
            </Stack>
          )}
        </Box>
      )}

      {/* Acción principal */}
      <Box sx={{ px: 2.5, pt: 1.5, pb: 2.5, mt: expandida ? 0 : 'auto' }}>
        <Stack direction="row" gap={1.5}>
          <Button
            fullWidth
            variant="contained"
            disableElevation
            size="large"
            onClick={handleComoLlegar}
            disabled={cargando}
            startIcon={<DirectionsWalk />}
            sx={{ height: 52, fontSize: 16, '&:hover': { bgcolor: DISENO.azulMarinoHover } }}
          >
            Cómo llegar
          </Button>
          {!expandida && (
            <Button
              variant="outlined"
              size="large"
              onClick={() => cambiarVista('detalle')}
              startIcon={<ExpandLess />}
              sx={{
                flexShrink: 0,
                height: 52,
                px: 2.5,
                fontSize: 16,
                bgcolor: 'rgba(255,255,255,0.55)',
                borderColor: DISENO.lavandaBorde,
                color: DISENO.texto,
                '&:hover': { bgcolor: 'rgba(255,255,255,0.8)', borderColor: DISENO.lavandaBorde },
              }}
            >
              Croquis
            </Button>
          )}
        </Stack>
      </Box>
    </Paper>
  );
};

export default SwipeableObjeto;
