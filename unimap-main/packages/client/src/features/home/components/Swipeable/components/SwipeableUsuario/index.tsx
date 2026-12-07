import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { add, format, getDay, startOfWeek } from 'date-fns';
import { es } from 'date-fns/locale';

import {
  Avatar,
  Box,
  Button,
  ButtonBase,
  IconButton,
  Paper,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material';
import { Close, EventAvailable, Logout, PlaceOutlined } from '@mui/icons-material';

import useSession from '../../../../../../hooks/useSession';
import useStore from '../../../../../../store';
import { DISENO } from '../../../../../../constants/diseno';
import { Carga } from '../../../../../../utils/types';
import { formatearNombre } from '../../../../../../components/map/MarkerObjeto';
import { nombreInterior } from '../../../../../../utils/croquis';
import {
  DIAS_SEMANA,
  abreviarClase,
  aMinutos,
  codigoLugar,
  minutosAhora,
  nombreDiaCorto,
  normalizarHora,
  ordenarCarga,
  proximaClase,
} from '../../../../../../utils/horario';

type SwipeableUsuarioProps = {
  /** Abre un lugar en el mapa (si es un aula, abre su edificio con el aula seleccionada) */
  onObjetoSeleccionado?: (id: string) => void;
};

type Vista = 'dia' | 'semana';

const claveCarga = (c: Carga) => `${c.dia}-${c.horaInicio}-${c.clase?._id}-${c.lugar?._id}`;

const iniciales = (nombres = '', apellidos = '') =>
  `${nombres.charAt(0)}${apellidos.charAt(0)}`.toUpperCase();

/** Bloque de una clase en la vista semanal */
const BloqueClase: FC<{ clase: Carga; activa: boolean; onClick: () => void }> = ({
  clase,
  activa,
  onClick,
}) => (
  <ButtonBase
    onClick={onClick}
    title={`${clase.clase?.nombre} · ${normalizarHora(clase.horaInicio)} – ${normalizarHora(clase.horaFin)}`}
    sx={{
      width: '100%',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      px: 0.5,
      py: 0.25,
      borderRadius: 1,
      bgcolor: activa ? DISENO.azulMarino : '#DCE4FB',
      color: activa ? 'common.white' : DISENO.azulMarino,
      border: `1px solid ${activa ? DISENO.azulMarino : '#C9D5F7'}`,
      textAlign: 'left',
      overflow: 'hidden',
    }}
  >
    <Typography fontSize={10.5} fontWeight={800} lineHeight={1.2} noWrap maxWidth="100%">
      {abreviarClase(clase.clase?.nombre)}
    </Typography>
    <Typography fontSize={10.5} fontFamily="monospace" lineHeight={1.2} noWrap maxWidth="100%">
      {codigoLugar(clase.lugar)}
    </Typography>
  </ButtonBase>
);

const SwipeableUsuario: FC<SwipeableUsuarioProps> = ({ onObjetoSeleccionado }) => {
  const { user } = useSession();
  const { logOut, cerrarSwipeable, objetosPorId } = useStore(
    ({ logOut, cerrarSwipeable, objetosPorId }) => ({ logOut, cerrarSwipeable, objetosPorId })
  );

  const hoy = getDay(new Date());
  const carga = useMemo(() => ordenarCarga(user?.cargaAcademica ?? []), [user]);
  const clasesHoy = useMemo(() => carga.filter(({ dia }) => Number(dia) === hoy), [carga, hoy]);

  const ahora = minutosAhora();
  const claseActual = clasesHoy.find(
    (c) => aMinutos(c.horaInicio) <= ahora && ahora < aMinutos(c.horaFin)
  );
  const siguienteHoy = clasesHoy.find((c) => aMinutos(c.horaInicio) > ahora);
  const proxima = useMemo(() => proximaClase(carga, hoy), [carga, hoy]);

  const [vista, setVista] = useState<Vista>(clasesHoy.length ? 'dia' : 'semana');
  const [diaSeleccionado, setDiaSeleccionado] = useState(hoy);
  const [seleccionada, setSeleccionada] = useState<string | null>(null);

  // Por defecto se selecciona la clase en curso o la próxima
  useEffect(() => {
    const inicial = claseActual ?? proxima;
    if (inicial) setSeleccionada(claveCarga(inicial));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [carga]);

  const claseSeleccionada = carga.find((c) => claveCarga(c) === seleccionada) ?? null;

  /** Edificio al que pertenece el lugar (las aulas pertenecen a un edificio) */
  const nombreEdificio = useCallback(
    (lugar?: Carga['lugar']) => {
      if (!lugar) return '';
      const edificio = lugar.pertenece ? objetosPorId[lugar.pertenece] : null;
      return formatearNombre((edificio ?? lugar).nombre);
    },
    [objetosPorId]
  );

  const describirLugar = (c: Carga) => {
    const edificio = nombreEdificio(c.lugar);
    const espacio = c.lugar?.pertenece ? nombreInterior(c.lugar.nombre) : '';
    return [edificio, espacio].filter(Boolean).join(' · ');
  };

  // Filas del horario: desde una hora antes de la primera clase hasta la última
  const horas = useMemo(() => {
    if (!carga.length) return [];
    const inicio = Math.max(0, Math.floor(Math.min(...carga.map((c) => aMinutos(c.horaInicio))) / 60) - 1);
    const fin = Math.floor(Math.max(...carga.map((c) => aMinutos(c.horaInicio))) / 60);
    return Array.from({ length: fin - inicio + 1 }, (_, i) => inicio + i);
  }, [carga]);

  const lunes = startOfWeek(new Date(), { weekStartsOn: 1 });
  const clasesDelDia = carga.filter(({ dia }) => Number(dia) === diaSeleccionado);

  /* ------------------------------ Estado de hoy ------------------------------ */
  let tituloEstado = '¡Vaya día! Sin clases hoy';
  let detalleEstado = proxima
    ? `Próxima: ${nombreDiaCorto(proxima.dia)} ${normalizarHora(proxima.horaInicio)} · ${nombreEdificio(proxima.lugar)}`
    : 'No tienes clases asignadas';
  if (claseActual) {
    tituloEstado = `En clase: ${claseActual.clase?.nombre}`;
    detalleEstado = `${describirLugar(claseActual)} · hasta ${normalizarHora(claseActual.horaFin)}`;
  } else if (siguienteHoy) {
    tituloEstado = `Siguiente: ${siguienteHoy.clase?.nombre}`;
    detalleEstado = `Hoy ${normalizarHora(siguienteHoy.horaInicio)} · ${describirLugar(siguienteHoy)}`;
  } else if (clasesHoy.length) {
    tituloEstado = '¡Terminaste por hoy!';
  }

  const handleLogOut = () => {
    logOut();
    cerrarSwipeable();
  };

  const seleccionarClase = (c: Carga) => setSeleccionada(claveCarga(c));

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'fixed',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 3,
        mx: 'auto',
        maxWidth: 600,
        height: '88svh',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: '24px 24px 0 0',
        boxShadow: '0 -8px 30px rgba(30, 45, 110, 0.18)',
        overflow: 'hidden',
        animation: 'subirPerfil 0.3s ease-out',
        '@keyframes subirPerfil': {
          from: { transform: 'translateY(40px)', opacity: 0 },
          to: { transform: 'translateY(0)', opacity: 1 },
        },
      }}
    >
      <Box sx={{ alignSelf: 'center', width: 36, height: 4, borderRadius: 2, bgcolor: '#D5D8E0', mt: 1.25, mb: 1.5 }} />

      {/* Encabezado */}
      <Stack direction="row" alignItems="center" gap={1.5} px={2.5}>
        <Avatar sx={{ width: 52, height: 52, bgcolor: DISENO.azulMarino, fontWeight: 700 }}>
          {iniciales(user?.nombres, user?.apellidos)}
        </Avatar>
        <Stack flex={1} minWidth={0}>
          <Typography variant="h5" fontWeight={700} noWrap>
            {user?.nombres} {user?.apellidos}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            No. de control {user?.clave}
            {user?.correo ? ` · ${user.correo}` : ''}
          </Typography>
        </Stack>
        <Tooltip title="Cerrar sesión">
          <IconButton onClick={handleLogOut} sx={{ bgcolor: DISENO.lavanda, color: DISENO.texto }}>
            <Logout fontSize="small" />
          </IconButton>
        </Tooltip>
        <IconButton onClick={cerrarSwipeable} aria-label="Cerrar" sx={{ bgcolor: DISENO.lavanda, color: DISENO.texto }}>
          <Close fontSize="small" />
        </IconButton>
      </Stack>

      {/* Estado de hoy */}
      <Stack
        direction="row"
        alignItems="center"
        gap={1.5}
        mx={2.5}
        mt={2}
        p={1.5}
        sx={{ borderRadius: 4, bgcolor: '#F1F3FC', border: `1px solid ${DISENO.lavandaBorde}` }}
      >
        <Box
          sx={{
            width: 40,
            height: 40,
            flexShrink: 0,
            borderRadius: '50%',
            display: 'grid',
            placeItems: 'center',
            bgcolor: '#DCE4FB',
            color: DISENO.azulMarino,
          }}
        >
          <EventAvailable fontSize="small" />
        </Box>
        <Stack flex={1} minWidth={0}>
          <Typography fontWeight={700} noWrap>
            {tituloEstado}
          </Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {detalleEstado}
          </Typography>
        </Stack>
        <Typography
          component="span"
          sx={{
            flexShrink: 0,
            px: 1.25,
            py: 0.25,
            borderRadius: 999,
            bgcolor: 'common.white',
            border: `1px solid ${DISENO.lavandaBorde}`,
            color: DISENO.azulMarino,
            fontWeight: 700,
            fontSize: 13,
          }}
        >
          {nombreDiaCorto(hoy)} {format(new Date(), 'd', { locale: es })}
        </Typography>
      </Stack>

      {/* Título + selector de vista */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" px={2.5} mt={2.5} mb={1.5}>
        <Typography variant="h6" fontWeight={700}>
          Horario de clases
        </Typography>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={vista}
          onChange={(_, valor: Vista | null) => valor && setVista(valor)}
          sx={{
            p: 0.5,
            borderRadius: 999,
            bgcolor: DISENO.lavanda,
            border: `1px solid ${DISENO.lavandaBorde}`,
            '& .MuiToggleButton-root': {
              border: 'none',
              borderRadius: '999px !important',
              px: 1.75,
              py: 0.5,
              textTransform: 'none',
              fontWeight: 600,
              color: DISENO.textoSecundario,
            },
            '& .Mui-selected': {
              bgcolor: 'common.white !important',
              color: `${DISENO.azulMarino} !important`,
              boxShadow: DISENO.sombra,
            },
          }}
        >
          <ToggleButton value="dia">Día</ToggleButton>
          <ToggleButton value="semana">Semana</ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      {/* Contenido */}
      <Box sx={{ flex: 1, overflow: 'auto' }}>
        {!carga.length && (
          <Typography color="text.secondary" px={2.5} py={4} textAlign="center">
            Aún no tienes clases asignadas.
          </Typography>
        )}

        {carga.length > 0 && vista === 'semana' && (
          <Box sx={{ display: 'grid', gridTemplateColumns: '52px repeat(7, minmax(0, 1fr))' }}>
            {/* Encabezado de días */}
            <Box
              sx={{
                display: 'contents',
                '& > *': {
                  position: 'sticky',
                  top: 0,
                  zIndex: 1,
                  bgcolor: '#F1F3FC',
                  py: 1,
                  borderBottom: `1px solid ${DISENO.lavandaBorde}`,
                },
              }}
            >
              <Stack justifyContent="center" alignItems="center">
                <Typography fontSize={12} fontWeight={600} color="text.secondary">
                  Hora
                </Typography>
              </Stack>
              {DIAS_SEMANA.map(({ dia, corto }, i) => {
                const esHoy = dia === hoy;
                return (
                  <ButtonBase
                    key={dia}
                    onClick={() => {
                      setDiaSeleccionado(dia);
                      setVista('dia');
                    }}
                    sx={{ display: 'flex', flexDirection: 'column', gap: 0.25 }}
                  >
                    <Typography fontSize={12} color={esHoy ? DISENO.azulMarino : 'text.secondary'} fontWeight={esHoy ? 700 : 400}>
                      {corto}
                    </Typography>
                    <Box
                      sx={{
                        width: 26,
                        height: 26,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 14,
                        fontWeight: 600,
                        bgcolor: esHoy ? DISENO.azulMarino : 'transparent',
                        color: esHoy ? 'common.white' : DISENO.texto,
                      }}
                    >
                      {format(add(lunes, { days: i }), 'd')}
                    </Box>
                  </ButtonBase>
                );
              })}
            </Box>

            {/* Filas por hora */}
            {horas.map((hora) => (
              <Box key={hora} sx={{ display: 'contents' }}>
                <Typography
                  fontFamily="monospace"
                  fontSize={13}
                  color="text.secondary"
                  sx={{ px: 1, pt: 1.25, borderBottom: '1px solid #ECEEF4', minHeight: 48 }}
                >
                  {String(hora).padStart(2, '0')}:00
                </Typography>
                {DIAS_SEMANA.map(({ dia }) => {
                  const clases = carga.filter(
                    (c) => Number(c.dia) === dia && Math.floor(aMinutos(c.horaInicio) / 60) === hora
                  );
                  return (
                    <Stack
                      key={dia}
                      gap={0.5}
                      sx={{ p: 0.375, borderBottom: '1px solid #ECEEF4', minHeight: 48, minWidth: 0 }}
                    >
                      {clases.map((c) => (
                        <BloqueClase
                          key={claveCarga(c)}
                          clase={c}
                          activa={claveCarga(c) === seleccionada}
                          onClick={() => seleccionarClase(c)}
                        />
                      ))}
                    </Stack>
                  );
                })}
              </Box>
            ))}
          </Box>
        )}

        {carga.length > 0 && vista === 'dia' && (
          <Box px={2.5}>
            {/* Selector de día */}
            <Stack direction="row" gap={0.75} mb={1.5} sx={{ overflowX: 'auto', scrollbarWidth: 'none' }}>
              {DIAS_SEMANA.map(({ dia, corto }) => {
                const activo = dia === diaSeleccionado;
                return (
                  <ButtonBase
                    key={dia}
                    onClick={() => setDiaSeleccionado(dia)}
                    sx={{
                      flex: '1 0 auto',
                      py: 0.75,
                      px: 1,
                      borderRadius: 999,
                      fontSize: 13,
                      fontWeight: 600,
                      bgcolor: activo ? DISENO.azulMarino : DISENO.lavanda,
                      color: activo ? 'common.white' : dia === hoy ? DISENO.azulMarino : DISENO.texto,
                    }}
                  >
                    {corto}
                  </ButtonBase>
                );
              })}
            </Stack>

            {!clasesDelDia.length && (
              <Typography color="text.secondary" py={3} textAlign="center">
                Sin clases este día.
              </Typography>
            )}

            <Stack gap={1}>
              {clasesDelDia.map((c) => {
                const activa = claveCarga(c) === seleccionada;
                return (
                  <ButtonBase
                    key={claveCarga(c)}
                    onClick={() => seleccionarClase(c)}
                    sx={{
                      justifyContent: 'flex-start',
                      gap: 1.5,
                      p: 1.5,
                      borderRadius: 3,
                      textAlign: 'left',
                      bgcolor: activa ? DISENO.azulMarino : '#F1F3FC',
                      color: activa ? 'common.white' : DISENO.texto,
                      border: `1px solid ${activa ? DISENO.azulMarino : DISENO.lavandaBorde}`,
                    }}
                  >
                    <Stack flexShrink={0} width={52}>
                      <Typography fontFamily="monospace" fontSize={14} fontWeight={700}>
                        {normalizarHora(c.horaInicio)}
                      </Typography>
                      <Typography fontFamily="monospace" fontSize={12} sx={{ opacity: 0.75 }}>
                        {normalizarHora(c.horaFin)}
                      </Typography>
                    </Stack>
                    <Stack minWidth={0}>
                      <Typography fontWeight={700} noWrap>
                        {c.clase?.nombre}
                      </Typography>
                      <Typography fontSize={14} noWrap sx={{ opacity: 0.8 }}>
                        {describirLugar(c)}
                      </Typography>
                    </Stack>
                  </ButtonBase>
                );
              })}
            </Stack>
          </Box>
        )}
      </Box>

      {/* Clase seleccionada */}
      {claseSeleccionada && (
        <Stack
          direction="row"
          alignItems="center"
          gap={2}
          px={2.5}
          pt={1.5}
          pb={2.5}
          sx={{ bgcolor: '#F1F3FC', borderTop: `1px solid ${DISENO.lavandaBorde}` }}
        >
          <Stack flex={1} minWidth={0}>
            <Typography variant="h6" fontWeight={700} noWrap>
              {claseSeleccionada.clase?.nombre}
            </Typography>
            <Typography variant="body2" color="text.secondary" noWrap>
              {nombreDiaCorto(claseSeleccionada.dia)} · {describirLugar(claseSeleccionada)} ·{' '}
              {normalizarHora(claseSeleccionada.horaInicio)} – {normalizarHora(claseSeleccionada.horaFin)}
            </Typography>
          </Stack>
          <Button
            variant="contained"
            disableElevation
            startIcon={<PlaceOutlined />}
            onClick={() => onObjetoSeleccionado?.(claseSeleccionada.lugar._id)}
            disabled={!claseSeleccionada.lugar?._id}
            sx={{ flexShrink: 0, height: 44, px: 2.5, fontSize: 15, '&:hover': { bgcolor: DISENO.azulMarinoHover } }}
          >
            Ubicar
          </Button>
        </Stack>
      )}
    </Paper>
  );
};

export default SwipeableUsuario;
