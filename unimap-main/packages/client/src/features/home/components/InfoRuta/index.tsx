import { FC } from 'react';

import { Paper, Stack, Typography } from '@mui/material';
import { DirectionsWalk } from '@mui/icons-material';

import CloseButton from '../../../../components/ui/CloseButton';
import useRuta from '../../../../hooks/useRuta';
import { PALETA } from '../../../../constants/paleta';

const formatearDistancia = (metros: number) =>
  metros >= 1000 ? `${(metros / 1000).toFixed(1)} km` : `${metros} m`;

const formatearDuracion = (segundos: number) =>
  `${Math.max(1, Math.round(segundos / 60))} min`;

const InfoRuta: FC = () => {
  const { ruta, limpiarRuta } = useRuta();

  if (!ruta) return null;

  const { nombreDestino, distancia, duracion } = ruta.properties;

  return (
    <Paper elevation={3} sx={{ borderRadius: 3, px: 2, py: 1 }}>
      <Stack direction="row" alignItems="center" gap={2}>
        <DirectionsWalk sx={{ color: PALETA.primary.main }} />
        <Stack flex={1} minWidth={0}>
          <Typography variant="body2" color="text.secondary" noWrap>
            Hacia {nombreDestino}
          </Typography>
          <Typography variant="subtitle1" fontWeight={600}>
            {formatearDuracion(duracion)} · {formatearDistancia(distancia)}
          </Typography>
        </Stack>
        <CloseButton onClick={limpiarRuta} />
      </Stack>
    </Paper>
  );
};

export default InfoRuta;
