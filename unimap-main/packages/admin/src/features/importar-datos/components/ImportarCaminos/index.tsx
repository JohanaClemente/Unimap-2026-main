import { FC, useCallback, useMemo, useState } from 'react';

import {
  Alert,
  Box,
  Button,
  Dialog,
  Fade,
  Stack,
  Typography,
} from '@mui/material';

import FileDragAndDrop from '../../../../components/forms/FileDragAndDrop';
import Select from '../../../../components/forms/Select';
import Checkbox from '../../../../components/forms/Checkbox';

import api from '@api';
import useAlert from '../../../../hooks/useAlert';

import {
  geoJsonCaminosSchema,
  getErrorMessage,
} from '../../../../utils/validators';
import ModalErrores from '../modal-errores';

type ResultadoImportacion = {
  total: number;
  vinculados: number;
  sinVincular: number;
};

/**
 * Importa la red de caminos del campus desde archivos GeoJSON con
 * geometrías LineString o MultiLineString (p. ej. exportados de QGIS).
 */
const ImportarCaminos: FC = () => {
  const setAlert = useAlert();

  const [indexArchivoErrores, setIndexArchivoErrores] = useState<number | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [errores, setErrores] = useState<string[][]>([]);
  const [campusSeleccionado, setCampusSeleccionado] = useState<string>('');
  const [reemplazar, setReemplazar] = useState(true);
  const [errorImportacion, setErrorImportacion] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacion | null>(null);

  const isModalOpen = useMemo(() => indexArchivoErrores !== null, [indexArchivoErrores]);

  const { mutate: importarCaminos, isLoading } = api.rutas.importar.useMutation({
    onSuccess: (respuesta) => {
      setFiles([]);
      setResultado(respuesta);
      setAlert({
        message: `${respuesta.total} caminos importados correctamente`,
        type: 'success',
      });
    },
    onError: ({ message }) => {
      setErrorImportacion(message);
    },
  });

  const { data: campus } = api.campus.obtener.useQuery();

  const handleImportar = async () => {
    const erroresArchivos: string[][] = [];
    setResultado(null);

    const geoJson = await Promise.all(
      files.map(async (file, index) => {
        let contenido: unknown;
        try {
          contenido = JSON.parse(await file.text());
        } catch {
          erroresArchivos[index] = ['El archivo no es un JSON válido.'];
          return null;
        }

        const result = await geoJsonCaminosSchema.safeParseAsync(contenido);
        if (result.success) return result.data;

        erroresArchivos[index] = getErrorMessage(result.error.errors);
        return null;
      })
    );

    if (erroresArchivos.length) {
      setErrores(erroresArchivos);
      setAlert({
        message: 'Ocurrieron errores en la validación de los archivos',
        type: 'error',
      });
      return;
    }

    importarCaminos({
      geoJson: geoJson as NonNullable<(typeof geoJson)[0]>[],
      campus: campusSeleccionado,
      reemplazar,
    });
  };

  const handleVerErrores = useCallback((index: number) => () => setIndexArchivoErrores(index), []);

  return (
    <>
      <Dialog open={isModalOpen}>
        <Stack minHeight={240} maxWidth={420} p={4} gap={3}>
          <Typography variant="h6">
            El archivo {files[indexArchivoErrores!]?.name} no cumple con el formato esperado
          </Typography>
          <Stack gap="4px">
            {errores[indexArchivoErrores!]?.map((error) => (
              <Typography key={error} color="error">
                {error}
              </Typography>
            ))}
          </Stack>
        </Stack>
        <Stack justifyContent="center" gap={2} p={4}>
          <Button variant="outlined" sx={{ alignSelf: 'center' }} onClick={() => setIndexArchivoErrores(null)}>
            Cerrar
          </Button>
        </Stack>
      </Dialog>

      <ModalErrores
        mensaje={errorImportacion}
        onClose={() => setErrorImportacion(null)}
        open={!!errorImportacion}
      />

      <Fade in>
        <Stack pt={2} gap={2} alignItems="center">
          <Typography>Sube aquí tus archivos GeoJSON de caminos</Typography>
          <Typography variant="body2" color="text.secondary" textAlign="center" maxWidth={560}>
            Geometrías <b>LineString</b> o <b>MultiLineString</b>. Propiedades opcionales:{' '}
            <code>nombre</code>, <code>qgisId</code>, <code>accesible</code>,{' '}
            <code>bidireccional</code> y <code>objetos</code> (qgisIds separados por coma). Los
            caminos se vinculan automáticamente a los objetos que tocan. Los caminos que se
            cruzan deben compartir el vértice del cruce (activa el autoensamblado en QGIS).
          </Typography>
          <FileDragAndDrop
            value={files}
            onChange={setFiles}
            accept="application/json,.geojson"
            onDeleted={(_, index) => {
              setErrores((prev) => prev.filter((__, i) => i !== index));
            }}
            fileAction={(_, index) =>
              errores[index] ? (
                <Stack>
                  <Button color="error" variant="outlined" onClick={handleVerErrores(index)}>
                    Ver errores
                  </Button>
                </Stack>
              ) : null
            }
          />
          <Select
            label="Campus"
            name="campus"
            value={campusSeleccionado}
            onChange={setCampusSeleccionado}
            options={campus!}
            sx={{ width: 320 }}
          />
          <Box>
            <Checkbox
              label="Reemplazar los caminos existentes del campus (incluidos los de prueba)"
              checked={reemplazar}
              onChange={setReemplazar}
            />
          </Box>
          <Button
            disabled={!files.length || !campusSeleccionado || isLoading}
            sx={{ width: 'min-content', alignSelf: 'center' }}
            onClick={handleImportar}
          >
            {isLoading ? 'Importando...' : 'Importar'}
          </Button>

          {resultado && (
            <Alert severity={resultado.sinVincular ? 'warning' : 'success'} sx={{ maxWidth: 560 }}>
              Se importaron <b>{resultado.total}</b> caminos; <b>{resultado.vinculados}</b> quedaron
              vinculados a algún objeto.
              {resultado.sinVincular > 0 &&
                ` ${resultado.sinVincular} no tocan ningún objeto: siguen sirviendo para trazar rutas, pero no aparecerán en el detalle de ningún objeto.`}
            </Alert>
          )}
        </Stack>
      </Fade>
    </>
  );
};

export default ImportarCaminos;
