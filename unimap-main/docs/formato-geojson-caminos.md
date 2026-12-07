# Formato GeoJSON para importar caminos

Este documento describe el formato que deben tener los archivos GeoJSON para cargar la red de caminos de un campus desde el **Admin → Importar datos → Caminos**.

Los caminos se usan para dos cosas:

1. **Trazar rutas** en la aplicación del alumno: desde su ubicación hasta el lugar seleccionado.
2. **Mostrar los caminos de cada objeto** en su formulario de detalle en el Admin.

---

## 1. Estructura general

El archivo debe ser una **`FeatureCollection`** con al menos un `Feature`. Cada `Feature` es un camino (o un grupo de caminos, si es `MultiLineString`).

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": {
        "nombre": "Andador principal",
        "qgisId": "C01",
        "accesible": true,
        "bidireccional": true,
        "objetos": "EA,EB"
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [-107.399313, 24.788294],
          [-107.399120, 24.788410],
          [-107.398950, 24.788530]
        ]
      }
    }
  ]
}
```

| Campo      | Obligatorio | Valor                              |
| ---------- | ----------- | ---------------------------------- |
| `type`     | Sí          | Siempre `"FeatureCollection"`      |
| `features` | Sí          | Arreglo con **al menos 1** Feature |

> Se pueden subir **varios archivos a la vez**. Todos se importan al campus seleccionado.

---

## 2. Geometría (`geometry`)

Solo se aceptan **líneas**. Los puntos y polígonos se rechazan.

### `LineString`: un camino

```json
"geometry": {
  "type": "LineString",
  "coordinates": [
    [-107.399313, 24.788294],
    [-107.398950, 24.788530]
  ]
}
```

- Debe tener **mínimo 2 puntos**.

### `MultiLineString`: varios caminos en un mismo Feature

```json
"geometry": {
  "type": "MultiLineString",
  "coordinates": [
    [[-107.3993, 24.7882], [-107.3990, 24.7885]],
    [[-107.3990, 24.7885], [-107.3987, 24.7885]]
  ]
}
```

- Cada línea interna debe tener **mínimo 2 puntos**.
- Al importar, **cada línea se guarda como un camino independiente** con las mismas propiedades. Si tiene `qgisId`, se le agrega un sufijo: `C01-1`, `C01-2`, …

### Coordenadas

- El orden es **`[longitud, latitud]`**: primero la longitud. Es el estándar GeoJSON y el error más común.
- El sistema de referencia es **WGS 84 (EPSG:4326)**, en grados decimales.
- Si los puntos traen altura (`[lng, lat, z]`), la altura se ignora.

| ✅ Correcto                 | ❌ Incorrecto (lat, lng invertidos) |
| -------------------------- | ---------------------------------- |
| `[-107.399313, 24.788294]` | `[24.788294, -107.399313]`         |

---

## 3. Propiedades (`properties`)

**Todas son opcionales**. `properties` puede omitirse o ser `null`. Las propiedades adicionales se ignoran, así que no estorban las columnas extra de QGIS.

| Propiedad       | Tipo                           | Por defecto | Descripción                                                                                                    |
| --------------- | ------------------------------ | ----------- | -------------------------------------------------------------------------------------------------------------- |
| `nombre`        | texto                          | —           | Nombre visible del camino (ej. "Andador central"). En el Admin aparece "Camino sin nombre" si no se indica.    |
| `qgisId`        | texto o número                 | —           | Identificador del camino en QGIS. Se usa en los mensajes de error y en el Admin.                               |
| `accesible`     | booleano, número o texto       | `true`      | Si el camino es apto para silla de ruedas (sin escalones).                                                     |
| `bidireccional` | booleano, número o texto       | `true`      | Si se puede recorrer en ambos sentidos. Con `false` solo se recorre **en el orden en que se dibujaron los puntos**. |
| `objetos`       | texto separado por comas o arreglo | —       | `qgisId` de los lugares que conecta el camino, además de los que se detectan automáticamente.                  |

### Valores aceptados para `accesible` y `bidireccional`

Se interpretan como **falso**:

- `false`
- `0`
- Los textos `"0"`, `"no"`, `"false"`, `"f"` y `"n"`, sin importar mayúsculas.

Cualquier otro valor cuenta como **verdadero**. Si el campo viene vacío o `null`, se toma el valor por defecto (`true`).

### Formas válidas de `objetos`

```json
"objetos": "EA,EB"
"objetos": ["EA", "EB"]
```

- Deben ser `qgisId` de **objetos raíz** del campus, es decir, edificios o lugares que no pertenecen a otro.
- Si algún `qgisId` no existe, **la importación completa se cancela** con un error como este:

  > El camino C01 hace referencia al objeto XX, que no existe en el campus.

---

## 4. Cómo se vinculan los caminos con los lugares

Normalmente **no hace falta llenar `objetos`**. Al importar, cada camino se vincula automáticamente a un lugar cuando se cumple cualquiera de estas condiciones:

- **Alguno de sus puntos cae dentro** del polígono del lugar.
- **Uno de sus extremos** (primer o último punto) queda a **8 metros o menos** del borde del lugar, por ejemplo en la entrada de un edificio.

Los caminos que no tocan ningún lugar **sí se importan** y sirven para trazar rutas, pero no aparecen en el detalle de ningún objeto. El resultado de la importación indica cuántos quedaron sin vincular.

**Recomendación:** termina los caminos en la puerta del edificio o un poco dentro de su polígono.

---

## 5. Cómo se conectan los caminos entre sí (importante)

Las rutas se calculan sobre un grafo. **Dos caminos están conectados solo si comparten exactamente un vértice**, con una tolerancia de unos 10 cm.

```
   ✅ Conectados                      ❌ No conectados
   (comparten el vértice X)           (se cruzan, pero sin vértice común)

        |                                  |
   -----X-----                        -----+-----
        |                                  |
```

- Sirve cualquier vértice compartido: un extremo o un punto intermedio.
- Si dos líneas **se cruzan visualmente sin compartir un vértice**, el sistema las considera **desconectadas**, y las rutas darán rodeos o no se encontrarán.

### Configuración recomendada en QGIS

1. Activa **Autoensamblado (Snapping)**: Proyecto → Opciones de autoensamblado. Ensambla a **vértices y segmentos**, con una tolerancia de unos 10 px.
2. Activa la **Edición topológica** y **"Evitar intersecciones"/"Intersecciones de autoensamblado"**, para que se cree un vértice en cada cruce.
3. Opcional: usa *Vectorial → Herramientas de geometría → **Dividir con líneas*** sobre la misma capa para partir los caminos en cada cruce.

---

## 6. Exportar desde QGIS

1. Clic derecho en la capa de caminos → **Exportar → Guardar objetos como…**
2. En **Formato**, elige **GeoJSON**.
3. En **SRC**, elige **EPSG:4326 - WGS 84**. Esto es indispensable aunque el proyecto use otro SRC.
4. Opcional: en *Opciones de capa*, `COORDINATE_PRECISION = 7`.
5. Guarda con extensión `.geojson` o `.json`.

---

## 7. Comportamiento de la importación

- **Reemplazar caminos existentes** (marcado por defecto): **borra todos los caminos del campus**, incluidos los de prueba, y deja solo los importados.
- **Sin reemplazar**: los caminos importados se **agregan** a los existentes. Si importas el mismo archivo dos veces, los caminos quedan duplicados.
- La **distancia** de cada camino se calcula automáticamente en metros. No hace falta incluirla.
- El **origen de la ruta**: si el usuario está a más de 300 m de cualquier camino, la ruta empieza en un punto simulado de la red.

---

## 8. Errores frecuentes

| Problema                                       | Causa probable                                                                   |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| "El archivo no es un JSON válido"              | El archivo está dañado o no es JSON.                                             |
| Error de validación en `geometry.type`         | La capa es de puntos o polígonos; debe ser de **líneas**.                        |
| Error de validación en `coordinates`           | Hay una línea con menos de 2 puntos.                                             |
| Los caminos aparecen en otro lugar del mundo   | Se exportó con un SRC distinto de EPSG:4326, o las coordenadas están invertidas. |
| "hace referencia al objeto …, que no existe"   | Un `qgisId` en `objetos` está mal escrito o pertenece a otro campus.             |
| Las rutas dan rodeos o "no hay ruta"           | Hay caminos que se cruzan **sin compartir vértice** (ver sección 5).             |
| Ningún camino aparece en el detalle del objeto | Los caminos no llegan al edificio: termínalos en la puerta o usa `objetos`.      |

---

## 9. Ejemplo completo

Este ejemplo tiene tres caminos:

- C01 y C02 se unen en el vértice `[-107.39910, 24.78840]`.
- C03 es una rampa de un solo sentido, que además no es accesible.

```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "properties": { "nombre": "Entrada principal - Edificio A", "qgisId": "C01" },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [-107.399313, 24.788294],
          [-107.39910, 24.78840]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": { "nombre": "Andador A - B", "qgisId": "C02", "objetos": "EA,EB" },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [-107.39910, 24.78840],
          [-107.39880, 24.78850],
          [-107.39850, 24.78860]
        ]
      }
    },
    {
      "type": "Feature",
      "properties": {
        "nombre": "Escaleras biblioteca",
        "qgisId": "C03",
        "accesible": "no",
        "bidireccional": false
      },
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [-107.39880, 24.78850],
          [-107.39875, 24.78870]
        ]
      }
    }
  ]
}
```
