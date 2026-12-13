# Entrega 05 — Aplicación completa

## Resumen

La aplicación final combina una API FastAPI con un frontal React/TypeScript
basado en el lienzo de 1600 × 1130 píxeles del mockup. Los datos reales proceden
de la capa Gold y las estimaciones del modelo Ridge guardado.

## Datos trimestrales

`src/data/build_dataset.py` conserva únicamente:

- `gener-març`
- `abril-juny`
- `juliol-setembre`
- `octubre-desembre`

Se excluyen los acumulados `gener-juny`, `gener-setembre` y `gener-desembre`.
La construcción falla si quedan duplicados municipio-fecha.

Tras regenerar los datos, el conjunto Oro pasó de 47.541 a 20.324 filas y
la evaluación temporal pasó de 6.119 a 1.667 observaciones de prueba.
El modelo Ridge obtuvo MAE 61,5407 €, RMSE 94,4670 € y MAPE 8,6927 %.

## Coordenadas

`src/data/build_geo.py` descarga el conjunto oficial
"Caps de municipi de Catalunya georeferenciats" desde la API Socrata
`wpyq-we8x`. Normaliza `codi_municipi_ine` a cinco dígitos y genera
`data/gold/municipios_geo.csv`.

## API

| Ruta | Resultado |
|---|---|
| `GET /api/meta` | Periodos, último periodo y MAE/MAPE |
| `GET /api/municipios` | Municipios con coordenadas |
| `GET /api/mapa?periodo=YYYY-Qn` | Renta por municipio |
| `GET /api/municipios/{codigo}?periodo=YYYY-Qn` | Ficha, histórico, percentil y estimación |

Los valores ausentes se representan como `null`. La fiabilidad baja se activa
con menos de ocho trimestres publicados y oculta las estimaciones futuras.

## Interfaz

El frontal mantiene las columnas 880/720, el área superior de 900 píxeles,
la franja de estados de 190 píxeles y el pie. El lienzo completo se escala
proporcionalmente en ventanas menores. El modo `?demo=1` muestra los datos
ilustrativos del mockup; el modo normal obtiene todos los valores de la API.

## Arranque

```powershell
.\.venv\Scripts\python.exe -m uvicorn api.main:app --reload --host 127.0.0.1 --port 8000
cd app\web
npm install
npm run dev
```
