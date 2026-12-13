"""Descarga los puntos oficiales de los caps de municipi de Catalunya."""
from pathlib import Path
import pandas as pd
import requests


RAIZ = Path(__file__).resolve().parents[2]
DESTINO = RAIZ / "data" / "gold" / "municipios_geo.csv"
URL = (
    "https://analisi.transparenciacatalunya.cat/resource/"
    "wpyq-we8x.json?$limit=5000"
)


def main():
    respuesta = requests.get(URL, timeout=120)
    respuesta.raise_for_status()
    datos = pd.DataFrame(respuesta.json())
    columnas = {
        "codi_municipi_ine": "codigo_territorial",
        "municipi": "municipio",
        "latitud": "lat",
        "longitud": "lon",
    }
    faltantes = [columna for columna in columnas if columna not in datos.columns]
    if faltantes:
        raise ValueError(
            f"Faltan columnas geograficas: {faltantes}. "
            f"Disponibles: {list(datos.columns)}"
        )
    geo = datos[list(columnas)].rename(columns=columnas).copy()
    geo["codigo_territorial"] = (
        geo["codigo_territorial"].astype("string").str.replace(r"\.0$", "", regex=True).str.zfill(5)
    )
    geo["lat"] = pd.to_numeric(geo["lat"], errors="coerce")
    geo["lon"] = pd.to_numeric(geo["lon"], errors="coerce")
    geo = geo.dropna(subset=["codigo_territorial", "municipio", "lat", "lon"])
    geo = geo.drop_duplicates("codigo_territorial", keep="last")
    geo = geo.sort_values("municipio")
    DESTINO.parent.mkdir(parents=True, exist_ok=True)
    geo.to_csv(DESTINO, index=False, encoding="utf-8")
    print(f"Coordenadas oficiales guardadas: {DESTINO}")
    print(f"Municipios georeferenciados: {len(geo):,}")
    print(f"Códigos INE de 5 dígitos: {geo['codigo_territorial'].str.len().eq(5).sum():,}")


if __name__ == "__main__":
    main()
