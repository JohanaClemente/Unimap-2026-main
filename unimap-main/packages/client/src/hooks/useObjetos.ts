import { useState, useMemo, useEffect } from 'react';

import api from '@api';
import useStore from '../store';
import { obtenerCentroide } from '../utils/functions';
import { Objeto } from '../utils/types';

const useObjetos = (campus?: string) => {
  const { objetoSeleccionado, setObjetosPorId } = useStore(
    ({ objetoSeleccionado, setObjetosPorId }) => ({
      objetoSeleccionado,
      setObjetosPorId,
    })
  );

  const [categoria, setCategoria] = useState<string>('');

  const { data: objetosApi } = api.objetos.obtenerTodos.useQuery(
    {
      campus: campus,
    },
    {
      enabled: !!campus,
      staleTime: Infinity,
    }
  );

  const objetos = useMemo(() => {
    if (!objetosApi) return [];
    return objetosApi.map((objeto) => ({
      ...objeto,
      centroide: obtenerCentroide(objeto.geometria),
    })) as unknown as Objeto[];
  }, [objetosApi]);

  const objetosRaiz = useMemo(
    () => objetos.filter(({ pertenece }) => !pertenece),
    [objetos]
  );

  const objetosEnCapa = useMemo(() => {
    // Inicialmente, los objetos en la capa son los objetos raíz del campus
    let objetosEnCapa = [...objetosRaiz];

    // Los espacios interiores (aulas, oficinas...) ya no se dibujan en el mapa:
    // se muestran en el croquis de la hoja de detalle del lugar.

    // Si existe una categoría seleccionada
    if (categoria) {
      objetosEnCapa = objetosEnCapa.filter(
        ({ categoria: { _id: categoriaObjeto }, _id }) =>
          categoriaObjeto === categoria || _id === objetoSeleccionado?._id
      );
    }

    return objetosEnCapa;
  }, [objetosRaiz, categoria, objetoSeleccionado]);
  
  const objetosPorId = useMemo(
    () => new Map(objetos.map((objeto) => [objeto._id, objeto])),
    [objetos]
  );
  
  const objetosEnCapaPorId = useMemo(
    () => new Map(objetosEnCapa.map((objeto) => [objeto._id, objeto])),
    [objetosEnCapa]
  );

  useEffect(() => {
    setObjetosPorId(objetos);
  }, [objetos, setObjetosPorId]);

  return {
    categoria,
    setCategoria,
    objetos,
    objetosEnCapa,
    objetosPorId,
    objetosEnCapaPorId,
  };
};

export default useObjetos;
