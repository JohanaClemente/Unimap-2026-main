/**
 * Genera caminos FALSOS para todos los campus (o uno en específico).
 *
 *   pnpm caminos:prueba            -> todos los campus
 *   pnpm caminos:prueba <campusId> -> un campus
 */
import 'dotenv/config';
import mongoose from 'mongoose';

import '../models';
import { Campus } from '../models';
import { generarCaminosPrueba } from '../controllers/trpc/rutas';

async function main() {
  const { MONGO_CNN } = process.env;
  if (!MONGO_CNN) throw new Error('Variable de entorno MONGO_CNN no configurada');

  await mongoose.connect(MONGO_CNN);

  const [, , campusId] = process.argv;
  const campus = await Campus.find(campusId ? { _id: campusId } : { activo: true }, 'nombre').lean();

  for (const { _id, nombre } of campus) {
    const total = await generarCaminosPrueba(String(_id));
    console.log(`${nombre}: ${total} caminos de prueba generados`);
  }

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
