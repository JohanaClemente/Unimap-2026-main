import { FC, useCallback } from 'react';

import { Stack, Chip, Icon } from '@mui/material';

import { type Categoria } from '../../../../utils/types';
import { DISENO, obtenerEstiloCategoria } from '../../../../constants/diseno';

type CategoriasProps = {
  categorias: Categoria[];
  onChange?: (categoria: Categoria) => void;
  value: string;
};

const Categorias: FC<CategoriasProps> = ({ categorias, onChange, value }) => {
  const handleClick = useCallback(
    (categoria: Categoria) => () => onChange && onChange(categoria),
    [onChange]
  );

  return (
    <Stack
      id="categorias"
      direction="row"
      gap={1}
      maxWidth="100%"
      overflow="auto"
      px={2}
      pb={1}
      zIndex={1}
      sx={{ scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}
    >
      {categorias.map((categoria) => {
        const seleccionada = categoria._id === value;
        const { acento } = obtenerEstiloCategoria(categoria._id);

        return (
          <Chip
            key={categoria._id}
            onClick={handleClick(categoria)}
            label={categoria.nombre}
            icon={<Icon fontSize="small">{categoria.icono}</Icon>}
            sx={{
              height: 40,
              px: 0.75,
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 600,
              flexShrink: 0,
              border: '1px solid',
              borderColor: seleccionada ? DISENO.azulMarino : DISENO.lavandaBorde,
              bgcolor: seleccionada ? DISENO.azulMarino : 'common.white',
              color: seleccionada ? 'common.white' : DISENO.texto,
              boxShadow: DISENO.sombra,
              '& .MuiChip-icon': {
                color: seleccionada ? 'common.white' : acento,
              },
              '&:hover, &:focus': {
                bgcolor: seleccionada ? DISENO.azulMarinoHover : '#F6F7FB',
              },
            }}
          />
        );
      })}
    </Stack>
  );
};

Categorias.defaultProps = {
  categorias: [],
};

export default Categorias;
