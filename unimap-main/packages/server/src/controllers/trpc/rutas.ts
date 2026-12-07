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
  objetosConectados,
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
  const edificios = (
    await Objeto.find(
      { campus: campusId, activo: true, pertenece: { $in: [null] } },
      'geometria'
    ).lean()
  ).filter(({ geometria }) => geometria?.coordinates?.length);

  const puntos = edificios.map(({ geometria }) => centroGeometria(geometria));

  const lineas = generarRedDePrueba(puntos);

  await Ruta.deleteMany({ campus: campusId, prueba: true });

  const rutas = await Ruta.insertMany(
    lineas.map(({ geometria, extremos }, i) => ({
      campus: campusId,
      nombre: `Camino de prueba ${i + 1}`,
      geometria,
      distancia: longitudLinea(geometria.coordinates as Coordenada[]),
      // Cada camino de prueba une el centro de dos edificios
      objetos: extremos.map((indice) => edificios[indice]._id),
      prueba: true,
    }))
  );

  return rutas.length;
}

/* -------------------------------------------------------------------------- */
/*                               Importación                                  */
/* -------------------------------------------------------------------------- */

const coordenadaImportarValidator = z
  .array(z.number())
  .min(2)
  .transform(([lng, lat]) => [lng, lat] as Coordenada);

const featureCaminoValidator = z.object({
  type: z.literal('Feature'),
  geometry: z.discriminatedUnion('type', [
    z.object({
      type: z.literal('LineString'),
      coordinates: z.array(coordenadaImportarValidator).min(2),
    }),
    z.object({
      type: z.literal('MultiLineString'),
      coordinates: z.array(z.array(coordenadaImportarValidator).min(2)).min(1),
    }),
  ]),
  properties: z
    .object({
      nombre: z.string().nullish(),
      qgisId: z.coerce.string().nullish(),
      accesible: z.union([z.boolean(), z.number(), z.string()]).nullish(),
      bidireccional: z.union([z.boolean(), z.number(), z.string()]).nullish(),
      /** qgisIds de los lugares que conecta, separados por coma (opcional) */
      objetos: z.union([z.string(), z.array(z.string())]).nullish(),
    })
    .passthrough()
    .nullish(),
});

export const geoJsonCaminosValidator = z.object({
  type: z.literal('FeatureCollection'),
  features: z.array(featureCaminoValidator).min(1),
});

/** Acepta true/false, 1/0, "si"/"no", "true"/"false" (por defecto `porDefecto`) */
const aBooleano = (valor: unknown, porDefecto = true) => {
  if (valor === null || valor === undefined || valor === '') return porDefecto;
  if (typeof valor === 'boolean') return valor;
  if (typeof valor === 'number') return valor !== 0;
  return !['0', 'no', 'false', 'f', 'n'].includes(String(valor).trim().toLowerCase());
};

const listaQgisIds = (valor: string | string[] | null | undefined) =>
  (Array.isArray(valor) ? valor : (valor ?? '').split(','))
    .map((v) => v.trim())
    .filter(Boolean);

/**
 * Importa caminos desde uno o varios GeoJSON (LineString o MultiLineString).
 * Cada camino se vincula automáticamente a los lugares que toca y, si se
 * indica la propiedad `objetos`, también a esos qgisIds.
 */
export const importar = privateProc
  .input(
    z.object({
      campus: z.string(),
      geoJson: z.array(geoJsonCaminosValidator).min(1),
      /** Borra los caminos existentes del campus (incluidos los de prueba) */
      reemplazar: z.boolean().default(true),
    })
  )
  .mutation(async ({ input, ctx }) => {
    const { campus, geoJson, reemplazar } = input;

    const campusBd = await Campus.findById(campus, '_id').lean();
    if (!campusBd) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'La institución no existe.' });
    }

    const lugares = await Objeto.find(
      { campus, activo: true, pertenece: { $in: [null] } },
      '_id qgisId geometria'
    ).lean();
    const lugaresPorQgisId = new Map(lugares.map((l) => [l.qgisId, l]));

    const nuevas: Partial<TRuta>[] = [];
    let vinculos = 0;

    geoJson.forEach(({ features }, indiceArchivo) => {
      features.forEach(({ geometry, properties }, indiceFeature) => {
        const p = properties ?? {};
        const referencia = p.qgisId || p.nombre || `${indiceArchivo + 1}.${indiceFeature + 1}`;

        // Objetos indicados explícitamente
        const explicitos = listaQgisIds(p.objetos).map((qgisId) => {
          const lugar = lugaresPorQgisId.get(qgisId);
          if (!lugar) {
            throw new TRPCError({
              code: 'CONFLICT',
              message: `El camino ${referencia} hace referencia al objeto ${qgisId}, que no existe en el campus.`,
            });
          }
          return lugar;
        });

        // Un MultiLineString se guarda como un camino por cada línea
        const lineas =
          geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;

        lineas.forEach((coordenadas, i) => {
          const conectados = objetosConectados(coordenadas, lugares);
          const objetos = [
            ...new Set([...explicitos, ...conectados].map(({ _id }) => String(_id))),
          ];
          vinculos += objetos.length;

          nuevas.push({
            campus,
            nombre: p.nombre ?? undefined,
            qgisId: p.qgisId ? (lineas.length > 1 ? `${p.qgisId}-${i + 1}` : p.qgisId) : undefined,
            geometria: { type: 'LineString', coordinates: coordenadas },
            distancia: longitudLinea(coordenadas),
            accesible: aBooleano(p.accesible),
            bidireccional: aBooleano(p.bidireccional),
            objetos,
            prueba: false,
            usuarioCreacion: ctx.session._id,
          });
        });
      });
    });

    if (reemplazar) {
      await Ruta.deleteMany({ campus });
    }
    await Ruta.insertMany(nuevas);

    return {
      total: nuevas.length,
      vinculados: nuevas.filter(({ objetos }) => objetos?.length).length,
      vinculos,
      sinVincular: nuevas.length - nuevas.filter(({ objetos }) => objetos?.length).length,
    };
  });

/**
 * Caminos que conectan con un objeto, como FeatureCollection.
 * Si el objeto es un espacio interior (aula), se usan los de su edificio.
 */
export const obtenerPorObjeto = publicProc
  .input(z.object({ id: z.string() }))
  .query(async ({ input: { id } }) => {
    const objeto = await Objeto.findById(id, '_id pertenece').lean();
    if (!objeto) {
      throw new TRPCError({ code: 'NOT_FOUND', message: 'El objeto no existe.' });
    }

    const lugarId = objeto.pertenece ?? objeto._id;
    const rutas = await Ruta.find({ objetos: lugarId, activo: true })
      .populate('objetos', '_id nombre qgisId')
      .lean();

    return {
      type: 'FeatureCollection' as const,
      features: rutas.map(({ _id, geometria, nombre, qgisId, distancia, accesible, prueba, objetos }) => ({
        type: 'Feature' as const,
        geometry: geometria,
        properties: {
          _id: String(_id),
          nombre,
          qgisId,
          distancia: Math.round(distancia ?? 0),
          accesible,
          prueba,
          objetos: (objetos as unknown as { _id: string; nombre: string; qgisId: string }[]).map(
            (o) => ({ _id: String(o._id), nombre: o.nombre, qgisId: o.qgisId })
          ),
        },
      })),
    };
  });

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
