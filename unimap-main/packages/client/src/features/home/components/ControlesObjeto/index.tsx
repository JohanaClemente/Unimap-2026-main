import { FC } from 'react';

import { IconButton, Stack } from '@mui/material';
import { Close } from '@mui/icons-material';

import useStore from '../../../../store';
import { DISENO } from '../../../../constants/diseno';

export type ControlesObjetoProps = {
  onClose: () => void;
};

/** Botón para cerrar el lugar seleccionado (los pisos se eligen en el croquis) */
const ControlesObjeto: FC<ControlesObjetoProps> = ({ onClose }) => {
  const objetoSeleccionado = useStore(({ objetoSeleccionado }) => objetoSeleccionado);

  if (!objetoSeleccionado) return null;

  return (
    <Stack direction="row" justifyContent="flex-end" width="100%">
      <IconButton
        aria-label="Cerrar"
        onClick={onClose}
        sx={{
          width: 44,
          height: 44,
          bgcolor: 'common.white',
          color: DISENO.texto,
          boxShadow: DISENO.sombra,
          '&:hover': { bgcolor: 'common.white' },
        }}
      >
        <Close />
      </IconButton>
    </Stack>
  );
};

export default ControlesObjeto;
