import { TGeometria } from '../models/geometria';
import { TLineString, TRuta } from '../models/ruta';

/** [longitud, latitud] */
export type Coordenada = [number, number];

const RADIO_TIERRA_M = 6371008.8;
/** Velocidad promedio caminando (m/s) ≈ 4.8 km/h */
export const VELOCIDAD_CAMINANDO = 1.33;

const toRad = (g: number) => (g * Math.PI) / 180;

export function distanciaHaversine([lng1, lat1]: Coordenada, [lng2, lat2]: Coordenada) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * RADIO_TIERRA_M * Math.asin(Math.sqrt(a));
}

export function longitudLinea(coordenadas: Coordenada[]) {
  let total = 0;
  for (let i = 1; i < coordenadas.length; i++) {
    total += distanciaHaversine(coordenadas[i - 1], coordenadas[i]);
  }
  return total;
}

/** Centro del bounding box (igual que leaflet getBounds().getCenter()) */
export function centroGeometria(geometria: TGeometria): Coordenada {
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;

  const visitar = (valor: unknown) => {
    if (!Array.isArray(valor)) return;
    if (typeof valor[0] === 'number') {
      const [lng, lat] = valor as number[];
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
      return;
    }
    valor.forEach(visitar);
  };

  visitar(geometria.coordinates);

  return [(minLng + maxLng) / 2, (minLat + maxLat) / 2];
}

/** Clave de un vértice: ~10 cm de tolerancia para unir vértices de distintos caminos */
const claveNodo = ([lng, lat]: Coordenada) => `${lng.toFixed(6)},${lat.toFixed(6)}`;

type Arista = {
  hacia: string;
  peso: number;
};

export type Grafo = {
  nodos: Map<string, Coordenada>;
  adyacencia: Map<string, Arista[]>;
};

type TramoRed = Pick<TRuta, 'geometria' | 'bidireccional'>;

/**
 * Construye el grafo de la red: cada segmento de cada camino es una arista.
 * Así los caminos se conectan en cualquier vértice compartido (cruces), no
 * solo en sus extremos, que es como QGIS suele dibujar las redes.
 */
export function construirGrafo(tramos: TramoRed[]): Grafo {
  const nodos = new Map<string, Coordenada>();
  const adyacencia = new Map<string, Arista[]>();

  const agregarArista = (desde: string, arista: Arista) => {
    if (!adyacencia.has(desde)) adyacencia.set(desde, []);
    adyacencia.get(desde)!.push(arista);
  };

  for (const { geometria, bidireccional } of tramos) {
    const coords = geometria.coordinates as Coordenada[];

    for (let i = 1; i < coords.length; i++) {
      const a = coords[i - 1];
      const b = coords[i];
      const kA = claveNodo(a);
      const kB = claveNodo(b);
      if (kA === kB) continue;

      if (!nodos.has(kA)) nodos.set(kA, a);
      if (!nodos.has(kB)) nodos.set(kB, b);

      const peso = distanciaHaversine(a, b);
      agregarArista(kA, { hacia: kB, peso });
      if (bidireccional !== false) agregarArista(kB, { hacia: kA, peso });
    }
  }

  return { nodos, adyacencia };
}

export function nodoMasCercano(grafo: Grafo, punto: Coordenada) {
  let mejor: { clave: string; coordenada: Coordenada; distancia: number } | null = null;

  for (const [clave, coordenada] of grafo.nodos) {
    const distancia = distanciaHaversine(punto, coordenada);
    if (!mejor || distancia < mejor.distancia) {
      mejor = { clave, coordenada, distancia };
    }
  }

  return mejor;
}

/**
 * Dijkstra simple. Las redes de un campus tienen pocos cientos de nodos,
 * así que una búsqueda lineal del mínimo es suficiente.
 */
export function caminoMasCorto(grafo: Grafo, origen: string, destino: string) {
  const distancias = new Map<string, number>([[origen, 0]]);
  const previo = new Map<string, string>();
  const visitados = new Set<string>();
  const pendientes = new Set<string>([origen]);

  while (pendientes.size) {
    let actual = '';
    let menor = Infinity;
    for (const nodo of pendientes) {
      const d = distancias.get(nodo)!;
      if (d < menor) {
        menor = d;
        actual = nodo;
      }
    }

    pendientes.delete(actual);
    if (actual === destino) break;
    visitados.add(actual);

    for (const arista of grafo.adyacencia.get(actual) ?? []) {
      if (visitados.has(arista.hacia)) continue;
      const nueva = menor + arista.peso;
      if (nueva < (distancias.get(arista.hacia) ?? Infinity)) {
        distancias.set(arista.hacia, nueva);
        previo.set(arista.hacia, actual);
        pendientes.add(arista.hacia);
      }
    }
  }

  if (!distancias.has(destino)) return null;

  const claves = [destino];
  while (claves[0] !== origen) claves.unshift(previo.get(claves[0])!);

  return {
    distancia: distancias.get(destino)!,
    coordenadas: claves.map((k) => grafo.nodos.get(k)!),
  };
}

/**
 * Genera una red de caminos FALSA para pruebas a partir de los centros
 * de los edificios: árbol de expansión mínima (garantiza conexión) más
 * algunas conexiones extra a los vecinos más cercanos. Cada tramo lleva
 * un punto intermedio desplazado para que no parezca una línea perfecta.
 */
export function generarRedDePrueba(
  puntos: Coordenada[],
  vecinosExtra = 2
): { geometria: TLineString; extremos: [number, number] }[] {
  const n = puntos.length;
  if (n < 2) return [];

  const aristas = new Set<string>();
  const clave = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

  // Prim
  const enArbol = new Array(n).fill(false);
  const costo = new Array(n).fill(Infinity);
  const padre = new Array(n).fill(-1);
  costo[0] = 0;

  for (let i = 0; i < n; i++) {
    let u = -1;
    for (let v = 0; v < n; v++) {
      if (!enArbol[v] && (u === -1 || costo[v] < costo[u])) u = v;
    }
    enArbol[u] = true;
    if (padre[u] !== -1) aristas.add(clave(u, padre[u]));

    for (let v = 0; v < n; v++) {
      const d = distanciaHaversine(puntos[u], puntos[v]);
      if (!enArbol[v] && d < costo[v]) {
        costo[v] = d;
        padre[v] = u;
      }
    }
  }

  // Vecinos más cercanos para crear ciclos (rutas alternativas)
  for (let i = 0; i < n; i++) {
    const cercanos = puntos
      .map((p, j) => ({ j, d: distanciaHaversine(puntos[i], p) }))
      .filter(({ j }) => j !== i)
      .sort((a, b) => a.d - b.d)
      .slice(0, vecinosExtra);
    for (const { j } of cercanos) aristas.add(clave(i, j));
  }

  return [...aristas].map((k) => {
    const [a, b] = k.split('-').map(Number);
    const [lngA, latA] = puntos[a];
    const [lngB, latB] = puntos[b];
    // Punto intermedio con una pequeña desviación perpendicular determinista
    const desvio = ((a * 7 + b * 13) % 5 - 2) * 0.04;
    const medio: Coordenada = [
      (lngA + lngB) / 2 - (latB - latA) * desvio,
      (latA + latB) / 2 + (lngB - lngA) * desvio,
    ];
    return {
      geometria: {
        type: 'LineString' as const,
        coordinates: [puntos[a], medio, puntos[b]],
      },
      extremos: [a, b] as [number, number],
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                 Relación entre caminos y lugares (objetos)                  */
/* -------------------------------------------------------------------------- */

/** Anillos exteriores e interiores de un Polygon o MultiPolygon */
function poligonosDe(geometria: TGeometria): Coordenada[][][] {
  const coords = geometria.coordinates as unknown;
  return geometria.type === 'Polygon'
    ? [coords as Coordenada[][]]
    : (coords as Coordenada[][][]);
}

function puntoEnAnillo([x, y]: Coordenada, anillo: Coordenada[]) {
  let dentro = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      dentro = !dentro;
    }
  }
  return dentro;
}

export function puntoEnGeometria(punto: Coordenada, geometria: TGeometria) {
  return poligonosDe(geometria).some(
    ([exterior, ...huecos]) =>
      !!exterior && puntoEnAnillo(punto, exterior) && !huecos.some((h) => puntoEnAnillo(punto, h))
  );
}

/** Distancia aproximada (m) de un punto al borde de un polígono */
export function distanciaABorde(punto: Coordenada, geometria: TGeometria) {
  const [lng0, lat0] = punto;
  const escala = Math.cos((lat0 * Math.PI) / 180);
  const aMetros = ([lng, lat]: Coordenada) => [
    (lng - lng0) * escala * 111_320,
    (lat - lat0) * 110_540,
  ];

  let minima = Infinity;
  for (const poligono of poligonosDe(geometria)) {
    for (const anillo of poligono) {
      for (let i = 1; i < anillo.length; i++) {
        const [ax, ay] = aMetros(anillo[i - 1]);
        const [bx, by] = aMetros(anillo[i]);
        const dx = bx - ax;
        const dy = by - ay;
        const largo = dx * dx + dy * dy;
        const t = largo ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / largo)) : 0;
        minima = Math.min(minima, Math.hypot(ax + t * dx, ay + t * dy));
      }
    }
  }
  return minima;
}

/** Distancia máxima (m) de un extremo del camino a un edificio para vincularlos */
export const DISTANCIA_VINCULO_M = 8;

/**
 * Lugares que conecta un camino: aquellos que contienen alguno de sus
 * vértices, o a cuyo borde llega uno de sus extremos (p. ej. una entrada).
 */
export function objetosConectados<T extends { _id: unknown; geometria: TGeometria }>(
  coordenadas: Coordenada[],
  objetos: T[]
) {
  const extremos = [coordenadas[0], coordenadas[coordenadas.length - 1]];
  return objetos.filter(
    ({ geometria }) =>
      !!geometria?.coordinates?.length &&
      (coordenadas.some((c) => puntoEnGeometria(c, geometria)) ||
        extremos.some((c) => distanciaABorde(c, geometria) <= DISTANCIA_VINCULO_M))
  );
}
