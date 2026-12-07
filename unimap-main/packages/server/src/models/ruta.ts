import { z } from 'zod';
import { Schema, Types, model } from 'mongoose';

/**
 * Coordenada GeoJSON: [longitud, latitud]
 */
export const coordenadaValidator = z.tuple([z.number(), z.number()]);

export const lineStringValidator = z.object({
  type: z.literal('LineString'),
  coordinates: z.array(coordenadaValidator).min(2),
});

/**
 * Una Ruta es un tramo de la red de caminos del campus.
 * Los tramos se conectan entre sí por sus vértices compartidos (cruces y
 * extremos) formando un grafo sobre el que se calculan los trazados.
 */
export const rutaValidator = z.object({
  _id: z.string().optional(),
  campus: z.string(),
  nombre: z.string().optional(),
  /** Identificador del camino en QGIS (opcional) */
  qgisId: z.string().optional(),
  /** Lugares (objetos raíz) que conecta este camino */
  objetos: z.array(z.string()).default([]),
  geometria: lineStringValidator,
  distancia: z.number().optional(),
  accesible: z.boolean().default(true),
  bidireccional: z.boolean().default(true),
  prueba: z.boolean().default(false),
  activo: z.boolean().default(true),
  usuarioCreacion: z.string().optional(),
  usuarioModificacion: z.string().optional(),
});

export type TLineString = z.infer<typeof lineStringValidator>;
export type TRuta = z.infer<typeof rutaValidator>;

const lineStringSchema = new Schema<TLineString>(
  {
    type: {
      type: String,
      enum: ['LineString'],
      required: true,
    },
    coordinates: {
      type: [[Number]],
      required: true,
    },
  },
  { _id: false }
);

const rutaSchema = new Schema<TRuta>(
  {
    campus: {
      type: Schema.Types.ObjectId as any,
      ref: 'Campus',
      required: true,
    },
    nombre: String,
    qgisId: String,
    objetos: [
      {
        type: Schema.Types.ObjectId as any,
        ref: 'Objeto',
      },
    ],
    geometria: {
      type: lineStringSchema,
      required: true,
    },
    /** Longitud del tramo en metros */
    distancia: {
      type: Number,
      min: 0,
    },
    accesible: {
      type: Boolean,
      default: true,
    },
    bidireccional: {
      type: Boolean,
      default: true,
    },
    /** Marca los caminos generados automáticamente para pruebas */
    prueba: {
      type: Boolean,
      default: false,
    },
    activo: {
      type: Boolean,
      required: true,
      default: true,
    },
    usuarioCreacion: {
      type: Types.ObjectId,
      ref: 'Usuario',
    },
    usuarioModificacion: {
      type: Types.ObjectId,
      ref: 'Usuario',
    },
  },
  {
    timestamps: {
      createdAt: 'fechaCreacion',
      updatedAt: 'fechaModificacion',
    },
    collection: 'rutas',
  }
);

rutaSchema.index({ geometria: '2dsphere' });
rutaSchema.index({ campus: 1, activo: 1 });
rutaSchema.index({ objetos: 1 });

export const Ruta = model<TRuta>('Ruta', rutaSchema);
