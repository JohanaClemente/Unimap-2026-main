import { FC } from 'react';

import { Box, Divider, IconButton, Paper, Stack } from '@mui/material';
import { Add, MyLocation, Remove } from '@mui/icons-material';

import useStore from '../../../../store';
import useCurrentPosition from '../../../../hooks/useCurrentPosition';
import { ALTURA_HOJA, DISENO } from '../../../../constants/diseno';
import { ZOOM_OBJETO } from '../../../../constants/map';

type ControlesMapaProps = {
  /** Sube los controles cuando la tarjeta del lugar está visible */
  elevado?: boolean;
};

const botonSx = {
  width: 52,
  height: 52,
  color: DISENO.texto,
  borderRadius: 0,
};

const ControlesMapa: FC<ControlesMapaProps> = ({ elevado = false }) => {
  const map = useStore(({ map }) => map);
  const posicion = useCurrentPosition();

  const irAMiUbicacion = () => {
    if (!map || !posicion) return;
    map.flyTo(
      { lat: posicion.latitude, lng: posicion.longitude },
      Math.max(map.getZoom(), ZOOM_OBJETO - 2),
      { duration: 0.6 }
    );
  };

  return (
    <Stack
      gap={1.5}
      alignItems="center"
      sx={{
        position: 'absolute',
        right: 16,
        bottom: elevado ? ALTURA_HOJA.ruta + ALTURA_HOJA.margen + 16 : 32,
        zIndex: 1,
        transition: 'bottom 0.25s ease',
      }}
    >
      <Box>
        <IconButton
          aria-label="Mi ubicación"
          onClick={irAMiUbicacion}
          disabled={!posicion}
          sx={{
            ...botonSx,
            borderRadius: '50%',
            bgcolor: 'common.white',
            boxShadow: DISENO.sombra,
            color: DISENO.azulMarino,
            '&:hover': { bgcolor: 'common.white' },
          }}
        >
          <MyLocation />
        </IconButton>
      </Box>
      <Paper
        elevation={0}
        sx={{
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 999,
          overflow: 'hidden',
          boxShadow: DISENO.sombra,
        }}
      >
        <IconButton aria-label="Acercar" onClick={() => map?.zoomIn()} sx={botonSx}>
          <Add />
        </IconButton>
        <Divider sx={{ mx: 1.5 }} />
        <IconButton aria-label="Alejar" onClick={() => map?.zoomOut()} sx={botonSx}>
          <Remove />
        </IconButton>
      </Paper>
    </Stack>
  );
};

export default ControlesMapa;
