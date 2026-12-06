import { middleware } from '../config/trpc';

import { obtenerSubdominio as getSubdominio } from '../utilities/functions';

const { DEV_SUB_DOMAIN, NODE_ENV } = process.env;

const esDev = NODE_ENV !== 'production';

export const obtenerSubdominio = middleware(async ({ ctx, next }) => {
  const { req } = ctx;

  // Prefer Origin header, fall back to host header, or empty string
  const originHeader = (req && (req.headers.origin as string)) || (req && (req.headers.host as string)) || '';

  // Safely extract subdomain from the origin/host; utilities will tolerate empty input
  const subdominioExtraido = getSubdominio(originHeader);

  const subdominioFinal = esDev ? DEV_SUB_DOMAIN : subdominioExtraido;

  // Merge with existing context so we don't drop req/session/filenames
  return next({ ctx: { ...ctx, subdominio: subdominioFinal } });
});