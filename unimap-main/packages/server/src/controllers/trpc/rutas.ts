import { z } from 'zod';
import { TRPCError } from '@trpc/server';

import { privateProc, publicProc } from '../../config/trpc';
import { Campus, Objeto, Ruta, TRuta } from '../../models';
import {
  Coordenada,
  VELOCIDAD_CAMINANDO,
  caminoMasCorto,
  centroGeometria,
  construirGrafo,
  distanciaHaversine,
  generarRedDePrueba,
  longitudLinea,
  nodoMasCercano,
} from '../../utilities/rutas';

/** Si el usuario está más lejos que esto de la red, se simula el origen */
const DISTANCIA_MAXIMA_ORIGEN_M = 300;

const latLngValidator = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

/**
 * Borra los caminos de prueba del campus y genera una red nueva
 * a partir de los edificios (objetos sin `pertenece`).
 */
export async function generarCaminosPrueba(campusId: string) {
  const edificios = await Objeto.find(
    { campus: campusId, activo: true, pertenece: { $in: [null] } },
    'geometria'
  ).lean();

  const puntos = edificios
    .filter(({ geometria }) => geometria?.coordinates?.length)
    .map(({ geometria }) => centroGeometria(geometria));

  const lineas = generarRedDePrueba(puntos);

  await Ruta.deleteMany({ campus: campusId, prueba: true });

  const rutas = await Ruta.insertMany(
    lineas.map((geometria, i) => ({
      campus: campusId,
      nombre: `Camino de prueba ${i + 1}`,
      geometria,
      distancia: longitudLinea(geometria.coordinates as Coordenada[]),
      prueba: true,
    }))
  );

  return rutas.length;
}

async function obtenerTramos(campusId: string) {
  let tramos = await Ruta.find(
    { campus: campusId, activo: true },
    'geometria distancia bidireccional'
  ).lean();

  // Mientras no existan caminos reales, se generan caminos falsos en desarrollo
  if (!tramos.length && process.env.NODE_ENV !== 'production') {
    await generarCaminosPrueba(campusId);
    tramos = await Ruta.find(
      { campus: campusId, activo: true },
      'geometria distancia bidireccional'
    ).lean();
  }

  return tramos as Pick<TRuta, 'geometria' | 'distancia' | 'bidireccional'>[];
}

/**
 * Red completa de caminos del campus como FeatureCollection.
 */
export const obtenerPorCampus = publicProc
  .input(z.object({ campusId: z.string() }))
  .query(async ({ input: { campusId } }) => {
    let rutas = await Ruta.find({ campus: campusId, activo: true }).lean();

    // Mientras no existan caminos reales, se generan caminos falsos en desarrollo
    if (!rutas.length && process.env.NODE_ENV !== 'production') {
      await generarCaminosPrueba(campusId);
      rutas = await Ruta.find({ campus: campusId, activo: true }).lean();
    }

    return {
      type: 'FeatureCollection' as const,
      features: rutas.map(({ geometria, ...ruta }) => ({
        type: 'Feature' as const,
        geometry: geometria,
        properties: {
          _id: String(ruta._id),
          nombre: ruta.nombre,
          distancia: ruta.distancia,
          accesible: ruta.accesible,
          prueba: ruta.prueba,
        },
      })),
    };
  });

/**
 * Traza la ruta más corta desde una posición (o un objeto) hasta un objeto.
 * Devuelve un Feature GeoJSON con geometría LineString.
 */
export const trazar = publicProc
  .input(
    z.object({
      campusId: z.string(),
      destinoId: z.string(),
      origen: latLngValidator.optional().nullable(),
      origenId: z.string().optional(),
    })
  )
  .query(async ({ input }) => {
    const { campusId, destinoId, origen, origenId } = input;

    const destino = await Objeto.findOne({ _id: destinoId, campus: campusId }).lean();
    if (!destino) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'El destino no existe.' });
    }

    // Las aulas se resuelven al edificio al que pertenecen
    const edificioDestino = destino.pertenece
      ? (await Objeto.findById(destino.pertenece, 'geometria').lean()) ?? destino
      : destino;
    const puntoDestino = centroGeometria(edificioDestino.geometria);

    const grafo = construirGrafo(await obtenerTramos(campusId));
    if (!grafo.nodos.size) {
      throw new TRPCError({
        code: 'PRECONDITION_FAILED',
        message: 'El campus no tiene caminos registrados.',
      });
    }

    let puntoOrigen: Coordenada | null = null;

    if (origenId) {
      const objetoOrigen = await Objeto.findById(origenId, 'geometria').lean();
      if (objetoOrigen) puntoOrigen = centroGeometria(objetoOrigen.geometria);
    } else if (origen) {
      puntoOrigen = [origen.lng, origen.lat];
    }

    let nodoOrigen = puntoOrigen ? nodoMasCercano(grafo, puntoOrigen) : null;
    let origenSimulado = false;

    if (!nodoOrigen || nodoOrigen.distancia > DISTANCIA_MAXIMA_ORIGEN_M) {
      // Origen simulado: el nodo más al sur del campus (p. ej. la entrada)
      origenSimulado = true;
      const [clave, coordenada] = [...grafo.nodos.entries()].reduce((a, b) =>
        b[1][1] < a[1][1] ? b : a
      );
      nodoOrigen = { clave, coordenada, distancia: 0 };
      puntoOrigen = coordenada;
    }

    const nodoDestino = nodoMasCercano(grafo, puntoDestino)!;
    const camino = caminoMasCorto(grafo, nodoOrigen.clave, nodoDestino.clave);

    if (!camino) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'No se encontró un camino hacia el destino.',
      });
    }

    // Conecta la posición real del usuario y el destino con la red
    const coordenadas: Coordenada[] = [...camino.coordenadas];
    if (puntoOrigen && distanciaHaversine(puntoOrigen, coordenadas[0]) > 1) {
      coordenadas.unshift(puntoOrigen);
    }
    if (distanciaHaversine(coordenadas[coordenadas.length - 1], puntoDestino) > 1) {
      coordenadas.push(puntoDestino);
    }

    const distancia = longitudLinea(coordenadas);

    return {
      type: 'Feature' as const,
      geometry: {
        type: 'LineString' as const,
        coordinates: coordenadas,
      },
      properties: {
        destinoId,
        nombreDestino: destino.nombre,
        distancia: Math.round(distancia),
        duracion: Math.round(distancia / VELOCIDAD_CAMINANDO),
        origenSimulado,
      },
    };
  });

/**
 * Regenera los caminos de prueba del campus.
 */
export const generarPrueba = privateProc
  .input(z.object({ campusId: z.string() }))
  .mutation(async ({ input: { campusId } }) => {
    const campus = await Campus.findById(campusId, '_id').lean();
    if (!campus) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'El campus no existe.' });
    }

    const total = await generarCaminosPrueba(campusId);
    return { total };
  });
