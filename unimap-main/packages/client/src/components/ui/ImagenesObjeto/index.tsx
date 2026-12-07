import { FC, useState } from 'react';

import { Box, Stack } from '@mui/material';
import { BrokenImageOutlined } from '@mui/icons-material';

type ImagenesObjetoProps = {
  imagenes?: string[];
  /** Alto de las fotos en px */
  alto?: number;
};

/** Carrusel horizontal de fotos del lugar */
const ImagenesObjeto: FC<ImagenesObjetoProps> = ({ imagenes = [], alto = 160 }) => {
  const [fallidas, setFallidas] = useState<Set<string>>(new Set());

  if (!imagenes.length) return null;

  return (
    <Stack
      direction="row"
      gap={1}
      overflow="auto"
      sx={{
        scrollSnapType: 'x mandatory',
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
      }}
    >
      {imagenes.map((src, i) => (
        <Box
          key={src}
          sx={{
            flex: imagenes.length === 1 ? '1 0 100%' : '0 0 78%',
            height: alto,
            borderRadius: 4,
            overflow: 'hidden',
            bgcolor: '#E8EBF6',
            scrollSnapAlign: 'start',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {fallidas.has(src) ? (
            <BrokenImageOutlined sx={{ color: 'text.secondary' }} />
          ) : (
            <img
              src={src}
              alt={`Foto ${i + 1} del lugar`}
              loading="lazy"
              onError={() => setFallidas((prev) => new Set(prev).add(src))}
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
          )}
        </Box>
      ))}
    </Stack>
  );
};

export default ImagenesObjeto;
