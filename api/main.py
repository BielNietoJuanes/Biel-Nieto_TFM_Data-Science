from pathlib import Path
import json
from datetime import date

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel


RAIZ = Path(__file__).resolve().parents[1]
DATOS = RAIZ / "data" / "gold" / "alquiler_municipios_dataset.csv"
GEO = RAIZ / "data" / "gold" / "municipios_geo.csv"
MODELO = RAIZ / "models" / "modelo_alquiler.joblib"
METADATOS = RAIZ / "models" / "metadatos_modelo.json"
REPORTES = RAIZ / "reports" / "metricas_modelos.csv"


class Municipio(BaseModel):
    codigo: str
    nombre: str
    lat: float | None = None
    lon: float | None = None


class SeriePunto(BaseModel):
    periodo: str
    renta: float | None
    publicada: bool


class EstimacionPunto(BaseModel):
    periodo: str
    renta: float


class Fiabilidad(BaseModel):
    nivel: str
    trimestres_publicados: int


class MunicipioDetalle(BaseModel):
    codigo: str
    nombre: str
    lat: float | None
    lon: float | None
    periodo: str
    renta: float | None
    ultimo_dato_publicado: float | None
    variacion_interanual: float | None
    percentil: float | None
    serie: list[SeriePunto]
    estimacion: list[EstimacionPunto] | None
    fiabilidad: Fiabilidad
    mae: float
    mape: float


def periodo_texto(fecha):
    return f"{fecha.year}-Q{fecha.quarter}"


def siguiente_periodo(fecha):
    if fecha.quarter == 4:
        return pd.Timestamp(year=fecha.year + 1, month=1, day=1)
    return pd.Timestamp(year=fecha.year, month=fecha.month + 3, day=1)


def cargar():
    faltantes = [str(p) for p in (DATOS, GEO, MODELO, METADATOS, REPORTES) if not p.exists()]
    if faltantes:
        raise RuntimeError(
            "Faltan artefactos: " + ", ".join(faltantes)
            + ". Ejecuta src\\data\\build_geo.py, src\\data\\build_dataset.py "
            "y src\\models\\train_models.py"
        )
    datos = pd.read_csv(DATOS, dtype={"codigo_territorial": "string"})
    datos["fecha_periodo"] = pd.to_datetime(datos["fecha_periodo"], errors="coerce")
    datos["renta_euros_mes"] = pd.to_numeric(datos["renta_euros_mes"], errors="coerce")
    geo = pd.read_csv(GEO, dtype={"codigo_territorial": "string"})
    modelo = joblib.load(MODELO)
    metadatos = json.loads(METADATOS.read_text(encoding="utf-8"))
    metricas = pd.read_csv(REPORTES)
    fila = metricas[metricas["modelo"] == metadatos["modelo_guardado"]].iloc[0]
    return datos, geo, modelo, float(fila["MAE_euros"]), float(fila["MAPE_porcentaje"])


datos, geo, modelo, MAE, MAPE = cargar()

app = FastAPI(title="Observatorio de la asequibilidad del alquiler")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/meta")
def meta():
    periodos = sorted(datos["fecha_periodo"].dropna().unique())
    return {
        "periodos": [periodo_texto(pd.Timestamp(p)) for p in periodos],
        "ultimo_periodo": periodo_texto(pd.Timestamp(periodos[-1])) if periodos else None,
        "MAE": MAE,
        "MAPE": MAPE,
    }


@app.get("/api/municipios", response_model=list[Municipio])
def municipios():
    nombres = (
        datos[["codigo_territorial", "municipio"]]
        .drop_duplicates("codigo_territorial")
        .sort_values("municipio")
    )
    salida = nombres.merge(
        geo[["codigo_territorial", "lat", "lon"]],
        on="codigo_territorial",
        how="left",
    )
    return [
        Municipio(
            codigo=str(fila.codigo_territorial),
            nombre=str(fila.municipio),
            lat=None if pd.isna(fila.lat) else float(fila.lat),
            lon=None if pd.isna(fila.lon) else float(fila.lon),
        )
        for fila in salida.itertuples(index=False)
    ]


@app.get("/api/mapa")
def mapa(periodo: str = Query(..., pattern=r"^\d{4}-Q[1-4]$")):
    año, trimestre = int(periodo[:4]), int(periodo[-1])
    fecha = pd.Timestamp(year=año, month=(trimestre - 1) * 3 + 1, day=1)
    corte = datos[datos["fecha_periodo"] == fecha][["codigo_territorial", "municipio", "renta_euros_mes"]]
    corte = corte.rename(columns={"codigo_territorial": "codigo", "municipio": "nombre", "renta_euros_mes": "renta"})
    return [
        {
            "codigo": str(fila.codigo),
            "nombre": str(fila.nombre),
            "renta": None if pd.isna(fila.renta) else float(fila.renta),
        }
        for fila in corte.itertuples(index=False)
    ]


@app.get("/api/municipios/{codigo}", response_model=MunicipioDetalle)
def municipio_detalle(codigo: str, periodo: str | None = Query(None, pattern=r"^\d{4}-Q[1-4]$")):
    codigo = str(codigo).zfill(5)
    base = datos[datos["codigo_territorial"] == codigo]
    if base.empty:
        raise HTTPException(status_code=404, detail="Municipio no encontrado")

    periodos = sorted(datos["fecha_periodo"].dropna().unique())
    ultimo = pd.Timestamp(periodos[-1])
    if periodo:
        año, trimestre = int(periodo[:4]), int(periodo[-1])
        fecha = pd.Timestamp(year=año, month=(trimestre - 1) * 3 + 1, day=1)
        if fecha not in periodos:
            raise HTTPException(status_code=404, detail="Periodo no disponible")
    else:
        fecha = ultimo

    fila_actual = base[base["fecha_periodo"] == fecha]
    renta = None
    if not fila_actual.empty:
        valor = fila_actual.iloc[0]["renta_euros_mes"]
        renta = None if pd.isna(valor) else float(valor)

    publicadas = base.dropna(subset=["renta_euros_mes"]).sort_values("fecha_periodo")
    ultima_publicada = None
    if not publicadas.empty:
        ultima_publicada = float(publicadas.iloc[-1]["renta_euros_mes"])

    fecha_anterior = pd.Timestamp(year=fecha.year - 1, month=fecha.month, day=1)
    anual = base[base["fecha_periodo"] == fecha_anterior]
    variacion = None
    if renta is not None and not anual.empty:
        anterior = anual.iloc[0]["renta_euros_mes"]
        if pd.notna(anterior) and float(anterior) != 0:
            variacion = (renta - float(anterior)) / float(anterior) * 100

    mapa_actual = datos[datos["fecha_periodo"] == fecha].dropna(subset=["renta_euros_mes"])
    percentil = None
    if renta is not None and not mapa_actual.empty:
        valores = mapa_actual["renta_euros_mes"].astype(float)
        percentil = float((valores < renta).mean() * 100)

    inicio = publicadas["fecha_periodo"].min() if not publicadas.empty else base["fecha_periodo"].min()
    serie_fechas = [pd.Timestamp(p) for p in periodos if pd.Timestamp(p) >= inicio and pd.Timestamp(p) <= fecha]
    por_fecha = base.set_index("fecha_periodo")["renta_euros_mes"]
    serie = []
    for f in serie_fechas:
        valor = por_fecha.get(f)
        publicado = pd.notna(valor)
        serie.append(SeriePunto(
            periodo=periodo_texto(f),
            renta=None if not publicado else float(valor),
            publicada=bool(publicado),
        ))

    n_publicados = int(publicadas.shape[0])
    estimacion = None
    if n_publicados >= 8:
        estimacion = []
        futura = siguiente_periodo(fecha)
        for _ in range(2):
            entrada = pd.DataFrame([{
                "codigo_territorial": codigo,
                "anio": futura.year,
                "trimestre": futura.quarter,
            }])
            valor = float(modelo.predict(entrada)[0])
            estimacion.append(EstimacionPunto(periodo=periodo_texto(futura), renta=max(0.0, valor)))
            futura = siguiente_periodo(futura)

    nombre_fila = base.iloc[0]["municipio"]
    geo_fila = geo[geo["codigo_territorial"] == codigo]
    lat = None if geo_fila.empty or pd.isna(geo_fila.iloc[0]["lat"]) else float(geo_fila.iloc[0]["lat"])
    lon = None if geo_fila.empty or pd.isna(geo_fila.iloc[0]["lon"]) else float(geo_fila.iloc[0]["lon"])
    return MunicipioDetalle(
        codigo=codigo,
        nombre=str(nombre_fila),
        lat=lat,
        lon=lon,
        periodo=periodo_texto(fecha),
        renta=renta,
        ultimo_dato_publicado=ultima_publicada,
        variacion_interanual=None if variacion is None else float(variacion),
        percentil=percentil,
        serie=serie,
        estimacion=estimacion,
        fiabilidad=Fiabilidad(
            nivel="alta" if n_publicados >= 8 else "baja",
            trimestres_publicados=n_publicados,
        ),
        mae=MAE,
        mape=MAPE,
    )
