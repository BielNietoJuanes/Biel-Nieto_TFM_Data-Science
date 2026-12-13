from pathlib import Path
import pandas as pd


RAIZ = Path(__file__).resolve().parents[1]
GOLD = RAIZ / "data" / "gold" / "alquiler_municipios_dataset.csv"


def test_gold_unico_por_municipio_y_trimestre():
    datos = pd.read_csv(GOLD, dtype={"codigo_territorial": "string"})
    assert not datos.duplicated(
        subset=["codigo_territorial", "fecha_periodo"]
    ).any()


def test_gold_solo_periodos_trimestrales():
    datos = pd.read_csv(GOLD)
    acumulados = {
        "gener-juny",
        "gener-setembre",
        "gener-desembre",
    }
    assert not datos["periodo"].isin(acumulados).any()
