import { useState, FC, SyntheticEvent, useCallback, useEffect, useRef } from 'react';

import {
  Autocomplete,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { KeyboardArrowDown, Search } from '@mui/icons-material';
import useStore from '../../../../store';
import useBusqueda from '../../../../hooks/useBusqueda';
import { DISENO } from '../../../../constants/diseno';

export type ItemBusqueda = {
  _id: string;
  nombre: string;
  tipo: 'servicio' | 'objeto' | 'clase';
  agrupador: string;
};

type SearchFieldProps = {
  onChange?: (selected: ItemBusqueda) => void;
  /** Texto a mostrar cuando hay un lugar seleccionado (p. ej. su nombre) */
  valor?: string;
};

const SearchField: FC<SearchFieldProps> = ({ onChange, valor = '' }) => {
  const campusId = useStore(({ campusId }) => campusId);

  const [isOpen, setIsOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const [texto, setTexto] = useState(valor);

  // Muestra el nombre del lugar seleccionado (o limpia al cerrarlo)
  useEffect(() => setTexto(valor), [valor]);

  const {
    handleChange: handleBusquedaChange,
    resultadoBusqueda,
    isLoading,
    query,
  } = useBusqueda(campusId);

  const handleChange = useCallback(
    (_: SyntheticEvent, value: ItemBusqueda) => {
      inputRef.current?.blur();
      console.log('onChange', value);
      if (onChange) onChange(value);
    },
    [onChange]
  );

  return (
    <Autocomplete
      id="searchField"
      loading={isLoading && !!query}
      loadingText="Buscando..."
      open={isOpen}
      onOpen={() => setIsOpen(true)}
      onClose={() => setIsOpen(false)}
      noOptionsText={
        query ? 'No se encontraron resultados' : 'Empieza a buscar...'
      }
      options={resultadoBusqueda || []}
      filterOptions={(options) => options}
      // @ts-expect-error - Item can never string
      onChange={handleChange}
      renderGroup={({ key, children, group }) => (
        <Stack key={key} alignItems="stretch" pt={2}>
          <Typography variant="body1" color="primary" pl={2}>
            {group}
          </Typography>
          {children}
        </Stack>
      )}
      blurOnSelect
      groupBy={(option) => option.agrupador}
      getOptionLabel={(option) => option.nombre}
      inputValue={texto}
      onInputChange={(_, value, reason) => {
        if (reason === 'reset') return;
        setTexto(value);
        if (reason === 'input') handleBusquedaChange(value);
      }}
      fullWidth
      popupIcon={<KeyboardArrowDown />}
      sx={{ flex: 1, minWidth: 0 }}
      renderInput={(params) => (
        <Stack width="100%">
          <TextField
            {...params}
            id="searchField"
            placeholder="Busca edificio, aula o servicio..."
            InputProps={{
              ...params.InputProps,
              startAdornment: (
                <InputAdornment position="start" sx={{ ml: 0.5 }}>
                  <Search sx={{ color: DISENO.azulMarino }} />
                </InputAdornment>
              ),
              sx: {
                height: 52,
                borderRadius: 999,
                backgroundColor: 'common.white',
                boxShadow: DISENO.sombra,
                '& fieldset': { border: 'none' },
                '& input::placeholder': {
                  color: DISENO.textoSecundario,
                  opacity: 1,
                },
              },
            }}
          />
        </Stack>
      )}
    />
  );
};

SearchField.defaultProps = {
  onChange: () => {},
};

export default SearchField;
